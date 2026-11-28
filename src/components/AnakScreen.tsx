'use client';

import { useEffect, useRef, useState } from 'react';
import { MobileAppShell } from '@/components/MobileAppShell';
import { subscribeToWebPush } from '@/components/PwaPushRegistrar';
import { ScrapbookGallery } from '@/components/ScrapbookSheet';
import { buildDummyStoryForCategory } from '@/lib/dummyStory';
import { playGentleChime } from '@/lib/gentleAudio';
import { triggerSoftHaptic } from '@/lib/haptics';
import { getSocket, type RoomStatePayload, type SyncedStoryPayload } from '@/lib/socket';
import { detectDominantObject, preloadYoloModel } from '@/lib/yolo';

interface AnakScreenProps {
  embedded?: boolean;
  externalCode?: string;
  onStateChange?: (state: RoomStatePayload) => void;
}

const FALLBACK_CATEGORIES = [
  { label: 'Mainan', icon: 'toys' },
  { label: 'Makanan / Minuman', icon: 'local_cafe' },
  { label: 'Benda Lucu', icon: 'auto_awesome' },
  { label: 'Buku / Alat Tulis', icon: 'menu_book' },
];

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function parseStoryAndQuestion(rawText: string, objectName: string): {
  storyText: string;
  chatQuestion: string;
} {
  const markerIdx = rawText.search(/PERTANYAAN\s*:/i);
  if (markerIdx === -1) {
    return {
      storyText: rawText.trim(),
      chatQuestion: `Hal menarik apa tentang ${objectName.toLowerCase()} yang ingin kamu ceritakan ke Ibu?`,
    };
  }
  const storyPart = rawText.slice(0, markerIdx).trim();
  const questionPart = rawText.slice(markerIdx).replace(/PERTANYAAN\s*:/i, '').trim();
  return {
    storyText: storyPart,
    chatQuestion:
      questionPart ||
      `Hal menarik apa tentang ${objectName.toLowerCase()} yang ingin kamu ceritakan ke Ibu?`,
  };
}

export function AnakScreen({ embedded = false, externalCode, onStateChange }: AnakScreenProps) {
  const [digits, setDigits] = useState<string[]>(['', '', '', '']);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const prevPhaseRef = useRef<string>('pairing');

  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [pushStatus, setPushStatus] = useState<'idle' | 'enabled' | 'info'>('idle');
  const [pushNote, setPushNote] = useState('');

  // Fase 2 (Reda) dimming progression
  const [redaElapsed, setRedaElapsed] = useState(0);

  // Fase 3 (Beralih) Camera + YOLOv8n + Streaming Story
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [fallbackSheetOpen, setFallbackSheetOpen] = useState(false);
  const [customObjectName, setCustomObjectName] = useState('');
  const [activeObjectName, setActiveObjectName] = useState<string | null>(null);
  const [streamStoryText, setStreamStoryText] = useState('');
  const [streamQuestion, setStreamQuestion] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [savingMemory, setSavingMemory] = useState(false);

  // Fase 4 (Simpan) Persistent SQLite memories
  const [persistedMemories, setPersistedMemories] = useState<SyncedStoryPayload[]>([]);

  const [roomState, setRoomState] = useState<RoomStatePayload>({
    code: '',
    phase: 'pairing',
    ibuConnected: false,
    anakConnected: false,
    darkModeActive: false,
    negoUsed: false,
    negoRemainingSec: 0,
    parentNote: 'Sebentar lagi kita main bareng Ibu, yuk!',
    lastEvent: '',
    currentStory: null,
    memories: [],
  });

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  const refreshPersistedMemories = async () => {
    try {
      const res = await fetch('/api/memories');
      if (!res.ok) return;
      const data = (await res.json()) as { memories?: SyncedStoryPayload[] };
      if (Array.isArray(data.memories)) {
        setPersistedMemories(data.memories);
      }
    } catch {
      // Ignore offline fetch failure
    }
  };

  const submitJoinCode = (code: string) => {
    if (!/^\d{4}$/.test(code)) {
      setJoinError('Masukkan 4 angka kode dari HP Ibu ya.');
      return;
    }
    setJoining(true);
    setJoinError(null);
    getSocket().emit('room:join', { code, role: 'anak' }, (res) => {
      setJoining(false);
      if (!res.ok || !res.state) {
        setJoinError(res.error || 'Kode belum cocok, coba cek lagi ya.');
        return;
      }
      triggerSoftHaptic(15);
      if (!embedded) window.sessionStorage.setItem('slonest_anak_code', code);
      setRoomState(res.state);
      onStateChange?.(res.state);
    });
  };

  useEffect(() => {
    refreshPersistedMemories();
    const socket = getSocket();

    const handleState = (next: RoomStatePayload) => {
      if (next.phase === 'ketuk' && prevPhaseRef.current !== 'ketuk') {
        playGentleChime();
      }
      if (next.phase !== 'beralih') {
        stopCamera();
      }
      if (next.phase === 'connected' || next.phase === 'pairing') {
        setCapturedPhoto(null);
        setActiveObjectName(null);
        setStreamStoryText('');
        setStreamQuestion('');
        setFallbackSheetOpen(false);
        setCustomObjectName('');
      }
      if (next.phase === 'simpan') {
        refreshPersistedMemories();
      }
      prevPhaseRef.current = next.phase;
      setRoomState(next);
      onStateChange?.(next);
    };

    const handleTick = ({ remainingSec }: { remainingSec: number }) => {
      setRoomState((prev) => ({ ...prev, negoRemainingSec: remainingSec }));
    };

    socket.on('room:state', handleState);
    socket.on('nego:tick', handleTick);

    if (externalCode && /^\d{4}$/.test(externalCode)) {
      socket.emit('room:join', { code: externalCode, role: 'anak' }, (res) => {
        if (res.ok && res.state) handleState(res.state);
      });
    } else {
      const savedCode = !embedded ? window.sessionStorage.getItem('slonest_anak_code') : null;
      if (savedCode && /^\d{4}$/.test(savedCode)) {
        setDigits(savedCode.split(''));
        socket.emit('room:sync', { code: savedCode, role: 'anak' }, (res) => {
          if (res.ok && res.state) handleState(res.state);
        });
      }
    }

    return () => {
      socket.off('room:state', handleState);
      socket.off('nego:tick', handleTick);
      stopCamera();
    };
  }, [embedded, externalCode, onStateChange]);

  // Fase 2 (Reda): Silent YOLOv8n Preload + Visual Slowdown Canvas
  useEffect(() => {
    if (roomState.phase !== 'reda') {
      setRedaElapsed(0);
      return;
    }

    // Silent background preloading of /models/yolov8n.onnx without technical loading UI
    preloadYoloModel();

    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const sec = Math.floor((Date.now() - startedAt) / 1000);
      setRedaElapsed(sec);
      if (sec >= 45 && roomState.code) {
        window.clearInterval(timer);
        getSocket().emit('phase:beralih', { code: roomState.code });
      }
    }, 1000);

    const canvas = canvasRef.current;
    if (!canvas) return () => window.clearInterval(timer);
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => window.clearInterval(timer);

    let animId = 0;
    const ripples: Array<{ x: number; y: number; r: number; vr: number; alpha: number }> = [];
    const leaves: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      rot: number;
      vrot: number;
      alpha: number;
    }> = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, rect.width);
      canvas.height = Math.max(1, rect.height);
    };
    resize();

    const spawnInteraction = (x: number, y: number) => {
      const elapsedSec = (Date.now() - startedAt) / 1000;
      const damping = Math.max(0.18, 1 - elapsedSec / 45);
      ripples.push({ x, y, r: 8, vr: 1.8 * damping, alpha: 0.48 });
      leaves.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 1.4 * damping,
        vy: (0.7 + Math.random() * 0.9) * damping,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.05 * damping,
        alpha: 0.72,
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      spawnInteraction(e.clientX - rect.left, e.clientY - rect.top);
    };
    canvas.addEventListener('pointerdown', onPointerMove);
    canvas.addEventListener('pointermove', onPointerMove);

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const elapsedSec = (Date.now() - startedAt) / 1000;
      const damping = Math.max(0.16, 1 - elapsedSec / 50);

      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        rp.r += rp.vr * damping;
        rp.alpha -= 0.007;
        if (rp.alpha <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(94, 154, 122, ${rp.alpha})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      for (let i = leaves.length - 1; i >= 0; i -= 1) {
        const lf = leaves[i];
        lf.x += lf.vx * damping;
        lf.y += lf.vy * damping;
        lf.rot += lf.vrot * damping;
        lf.alpha -= 0.005;
        if (lf.alpha <= 0 || lf.y > canvas.height + 20) {
          leaves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 8, 4.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(94, 154, 122, ${lf.alpha})`;
        ctx.fill();
        ctx.restore();
      }

      animId = window.requestAnimationFrame(tick);
    };
    animId = window.requestAnimationFrame(tick);

    return () => {
      window.clearInterval(timer);
      window.cancelAnimationFrame(animId);
      canvas.removeEventListener('pointerdown', onPointerMove);
      canvas.removeEventListener('pointermove', onPointerMove);
    };
  }, [roomState.phase, roomState.code]);

  // Fase 3 (Beralih): Start rear camera automatically when entering viewfinder
  useEffect(() => {
    if (roomState.phase !== 'beralih' || capturedPhoto || activeObjectName) {
      stopCamera();
      return;
    }

    let cancelled = false;
    setCameraUnavailable(false);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraUnavailable(true);
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setCameraReady(true);
        window.setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        }, 50);
      })
      .catch(() => {
        if (!cancelled) setCameraUnavailable(true);
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [roomState.phase, capturedPhoto, activeObjectName]);

  const handleDigitChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    setJoinError(null);

    if (clean && idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }

    const combined = next.join('');
    if (combined.length === 4 && next.every((d) => d !== '')) {
      submitJoinCode(combined);
    }
  };

  const handleDigitKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handleEnablePush = async () => {
    triggerSoftHaptic();
    const result = await subscribeToWebPush(roomState.code, 'anak');
    if (result.ok) {
      setPushStatus('enabled');
      setPushNote('Sinyal ketukan lembut aktif!');
    } else {
      setPushStatus('info');
      setPushNote(result.reason || 'Sinyal langsung via layar tetap aktif.');
    }
  };

  const handleNego = () => {
    if (!roomState.code || roomState.negoUsed) return;
    triggerSoftHaptic(14);
    getSocket().emit('ketuk:nego', { code: roomState.code });
  };

  const handleReadyNow = () => {
    if (!roomState.code) return;
    triggerSoftHaptic();
    getSocket().emit('phase:reda', { code: roomState.code });
  };

  const streamStoryForObject = async (objectName: string, photoUrl: string) => {
    setCapturedPhoto(photoUrl);
    setActiveObjectName(objectName);
    setFallbackSheetOpen(false);
    setStreamStoryText('');
    setStreamQuestion('');
    setIsStreaming(true);

    let fullRaw = '';
    try {
      const res = await fetch('/api/story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objectName }),
      });

      if (res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          fullRaw += decoder.decode(value, { stream: true });
          const parsed = parseStoryAndQuestion(fullRaw, objectName);
          setStreamStoryText(parsed.storyText);
          if (fullRaw.search(/PERTANYAAN\s*:/i) !== -1) {
            setStreamQuestion(parsed.chatQuestion);
          }
        }
      }
    } catch {
      // Silent fallback
    }

    const finalParsed = fullRaw.trim()
      ? parseStoryAndQuestion(fullRaw, objectName)
      : buildDummyStoryForCategory(objectName);

    setStreamStoryText(finalParsed.storyText);
    setStreamQuestion(finalParsed.chatQuestion);
    setIsStreaming(false);

    if (roomState.code) {
      getSocket().emit('story:preview', {
        code: roomState.code,
        objectName,
        photoDataUrl: photoUrl,
        storyText: finalParsed.storyText,
        chatQuestion: finalParsed.chatQuestion,
      });
    }
  };

  const handleShutterClick = async () => {
    triggerSoftHaptic(18);
    let snapshotUrl = '/images/step_03_beralih.png';
    let detectionSource: HTMLVideoElement | HTMLCanvasElement | null = null;

    if (cameraReady && videoRef.current && videoRef.current.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height =
        Math.round((videoRef.current.videoHeight / videoRef.current.videoWidth) * 480) || 640;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        snapshotUrl = canvas.toDataURL('image/jpeg', 0.8);
        detectionSource = canvas;
      }
    }

    stopCamera();
    setCapturedPhoto(snapshotUrl);

    if (detectionSource) {
      const result = await detectDominantObject(detectionSource);
      if (result.detected && result.label) {
        await streamStoryForObject(result.label, snapshotUrl);
        return;
      }
    }

    // Immediate warm fallback bottom sheet without technical error messages
    setFallbackSheetOpen(true);
  };

  const handleUploadPhoto = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = async () => {
        setCapturedPhoto(dataUrl);
        const result = await detectDominantObject(img);
        if (result.detected && result.label) {
          await streamStoryForObject(result.label, dataUrl);
        } else {
          setFallbackSheetOpen(true);
        }
      };
      img.onerror = () => {
        setCapturedPhoto(dataUrl);
        setFallbackSheetOpen(true);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSelectFallbackCategory = async (category: string) => {
    triggerSoftHaptic();
    const chosen = customObjectName.trim() || category;
    await streamStoryForObject(chosen, capturedPhoto || '/images/step_03_beralih.png');
  };

  const handleSaveToMemoryBook = async () => {
    if (!roomState.code || !activeObjectName || !streamStoryText) return;
    triggerSoftHaptic(16);
    setSavingMemory(true);

    const payload = {
      id: `story-${Date.now()}`,
      roomCode: roomState.code,
      objectName: activeObjectName,
      photoDataUrl: capturedPhoto || '/images/step_04_simpan.png',
      storyText: streamStoryText,
      chatQuestion:
        streamQuestion ||
        `Hal seru apa tentang ${activeObjectName.toLowerCase()} yang pengin diceritakan ke Ibu?`,
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await fetch('/api/memories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as { memories?: SyncedStoryPayload[] };
        if (Array.isArray(data.memories)) {
          setPersistedMemories(data.memories);
        }
      }
    } catch {
      // Proceed smoothly even if offline
    }

    getSocket().emit('story:synced', {
      code: roomState.code,
      objectName: payload.objectName,
      photoDataUrl: payload.photoDataUrl,
      storyText: payload.storyText,
      chatQuestion: payload.chatQuestion,
    });
    setSavingMemory(false);
  };

  const isDark = roomState.darkModeActive || roomState.phase === 'emergency_dark';
  const redaBgColor = redaElapsed >= 25 ? '#B7CFC5' : redaElapsed >= 12 ? '#C6DED2' : '#DFF0E5';

  const combinedMemories = (() => {
    const map = new Map<string, SyncedStoryPayload>();
    for (const m of roomState.memories) map.set(m.id, m);
    for (const m of persistedMemories) {
      if (!map.has(m.id)) map.set(m.id, m);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  })();

  return (
    <MobileAppShell embedded={embedded} darkSurface={isDark}>
      {isDark ? (
        <div
          aria-label="Layar istirahat tenang"
          className="flex-1 w-full bg-emergency-dark transition-opacity duration-1000 ease-out"
        />
      ) : roomState.phase === 'pairing' || !roomState.anakConnected ? (
        <div
          key="pairing"
          className="animate-screen-enter flex-1 flex flex-col items-center justify-between p-6 overflow-hidden"
          style={{ backgroundImage: 'linear-gradient(180deg, #DCEEF8 0%, #F9FAF8 45%)' }}
        >
          <div />
          <div className="w-full max-w-sm flex flex-col items-center text-center gap-5">
            <img
              src="/images/sloth_waving_hero.webp"
              alt="Kungkang Slonest melambai ramah"
              className="w-32 h-auto object-contain"
            />
            <h1 className="font-display text-2xl font-bold text-text-primary leading-snug">
              Halo! Masukkan kode dari HP Ibu ya
            </h1>
            <div className="flex items-center justify-center gap-3">
              {digits.map((d, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={d}
                  aria-label={`Angka PIN ke-${idx + 1}`}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  className="w-[60px] h-[68px] rounded-2xl border-2 border-border-soft bg-surface-card text-center font-display text-3xl font-extrabold text-text-primary focus:outline-none focus:border-accent-tenang transition-colors"
                />
              ))}
            </div>
            {joinError ? (
              <p className="font-sans text-sm text-accent-ketuk font-medium">{joinError}</p>
            ) : null}
          </div>

          <button
            type="button"
            disabled={joining}
            onClick={() => {
              triggerSoftHaptic();
              submitJoinCode(digits.join(''));
            }}
            className="w-full h-16 rounded-2xl bg-accent-tenang active:scale-[0.98] text-white font-sans text-base font-bold transition-all disabled:opacity-60"
          >
            {joining ? 'Menyambungkan...' : 'Sambungkan'}
          </button>
        </div>
      ) : roomState.phase === 'connected' ? (
        <div
          key="connected"
          className="animate-screen-enter flex-1 flex flex-col items-center justify-between p-6 overflow-hidden"
        >
          <div className="pt-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-accent-tenang-soft px-4 py-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-accent-tenang animate-calm-dot" aria-hidden="true" />
              <span className="font-sans text-xs font-semibold text-text-primary">
                Terhubung dengan HP Ibu • #{roomState.code}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center text-center gap-4">
            <img
              src="/images/sloth_waving_hero.webp"
              alt="Kungkang menemani anak"
              className="w-36 h-auto object-contain"
            />
            <h1 className="font-display text-2xl font-bold text-text-primary">
              Layar sudah siap menemanimu
            </h1>
          </div>

          <div className="w-full rounded-3xl bg-surface-card border border-border-soft shadow-calm p-5 flex flex-col gap-3 text-center">
            <p className="font-sans text-sm text-text-secondary leading-relaxed">
              Aktifkan nada ketukan lembut agar sinyal dari HP Ibu bisa masuk saat layar dipakai menonton.
            </p>
            {pushStatus === 'enabled' ? (
              <span className="inline-flex items-center justify-center rounded-2xl bg-accent-tenang-soft py-3 px-4 font-sans text-sm font-bold text-text-primary">
                {pushNote}
              </span>
            ) : (
              <button
                type="button"
                onClick={handleEnablePush}
                className="w-full h-14 rounded-2xl bg-accent-tenang active:scale-[0.98] text-white font-sans text-sm font-bold transition-transform"
              >
                Aktifkan Sinyal Lembut
              </button>
            )}
            {pushStatus === 'info' && pushNote ? (
              <span className="font-sans text-xs text-text-muted">{pushNote}</span>
            ) : null}
          </div>
        </div>
      ) : roomState.phase === 'ketuk' ? (
        <div
          key="ketuk"
          className="animate-screen-enter flex-1 flex flex-col items-center justify-between p-6 bg-accent-tenang-soft overflow-hidden"
        >
          <div className="pt-2">
            <span className="inline-flex rounded-full bg-surface-card px-4 py-1.5 font-sans text-xs font-semibold text-text-secondary">
              Sapaan dari Ibu
            </span>
          </div>

          <div className="flex flex-col items-center text-center gap-4 max-w-xs">
            <img
              src="/images/step_01_ketuk.png"
              alt="Kungkang mengintip pelan"
              className="w-40 h-auto object-contain animate-sloth-peek"
            />
            <h1 className="font-display text-2xl font-bold text-text-primary leading-snug">
              {roomState.parentNote || 'Sebentar lagi kita main bareng Ibu, yuk!'}
            </h1>
          </div>

          <div className="w-full flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={handleNego}
              className="w-full h-16 rounded-full bg-accent-tenang text-white font-sans text-base font-bold active:scale-[0.98] transition-transform"
            >
              Bentar Bu, 2 Menit Lagi
            </button>
            <button
              type="button"
              onClick={handleReadyNow}
              className="font-sans text-sm font-semibold text-text-secondary py-2 px-4 active:scale-95 transition-transform"
            >
              Aku siap sekarang
            </button>
          </div>
        </div>
      ) : roomState.phase === 'nego' ? (
        <div
          key="nego"
          className="animate-screen-enter flex-1 flex flex-col items-center justify-center p-6 bg-accent-tenang-soft overflow-hidden"
        >
          <div className="w-full max-w-xs flex flex-col items-center text-center gap-6">
            <div className="relative w-44 h-44 flex items-center justify-center">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                <circle cx="60" cy="60" r="54" fill="none" stroke="#FFFFFF" strokeWidth="8" />
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  fill="none"
                  stroke="#5E9A7A"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray="339.292"
                  strokeDashoffset={
                    339.292 * (1 - Math.max(0, Math.min(100, (roomState.negoRemainingSec / 120) * 100)) / 100)
                  }
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <span className="absolute font-display text-4xl font-bold text-text-primary tabular-nums">
                {formatCountdown(roomState.negoRemainingSec)}
              </span>
            </div>

            <h1 className="font-display text-2xl font-bold text-text-primary leading-snug">
              Oke, 2 menit lagi kita pelan-pelan berhenti ya.
            </h1>
          </div>
        </div>
      ) : roomState.phase === 'reda' ? (
        <div
          key="reda"
          className="animate-screen-enter relative flex-1 flex flex-col items-center justify-center p-6 overflow-hidden transition-colors duration-1000 ease-out"
          style={{ backgroundColor: redaBgColor }}
        >
          <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 w-full h-full touch-none" />
          <div className="relative z-10 w-full max-w-xs flex flex-col items-center text-center gap-5 pointer-events-none">
            <div className="w-44 h-44 rounded-full bg-surface-card/65 flex items-center justify-center animate-calm-breathe">
              <img src="/images/step_02_reda.png" alt="Kungkang rebahan tenang" className="w-36 h-auto object-contain" />
            </div>
            <h1 className="font-display text-2xl font-bold text-text-primary">Tarik napas... hembuskan...</h1>
            <p className="font-sans text-sm text-text-secondary">
              Pelan-pelan ya... sentuh layarnya dan lihat daun melambat.
            </p>
          </div>
        </div>
      ) : roomState.phase === 'beralih' ? (
        activeObjectName ? (
          <div
            key="beralih-story"
            className="animate-screen-enter flex-1 flex flex-col justify-between p-5 bg-surface-base overflow-hidden"
          >
            <div className="flex items-center justify-center pt-1 shrink-0">
              <div className="rounded-2xl bg-surface-card p-2 border border-border-soft shadow-calm -rotate-2">
                <img
                  src={capturedPhoto || '/images/step_03_beralih.png'}
                  alt={activeObjectName}
                  className="w-32 h-32 rounded-xl object-cover"
                />
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center gap-3 my-2 overflow-y-auto px-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex rounded-full bg-accent-tenang-soft px-3.5 py-1 font-display text-sm font-bold text-text-primary">
                  {activeObjectName}
                </span>
                <button
                  type="button"
                  onClick={() => setFallbackSheetOpen(true)}
                  className="font-sans text-xs font-semibold text-text-secondary underline-offset-2 hover:underline"
                >
                  Ganti nama benda
                </button>
              </div>

              <p className="font-story text-[18px] font-semibold leading-[1.7] text-text-primary">
                {streamStoryText}
                {isStreaming ? (
                  <span className="inline-block w-1.5 h-5 ml-1 align-middle bg-accent-tenang rounded-full animate-pulse" />
                ) : null}
              </p>

              {streamQuestion ? (
                <div className="rounded-2xl bg-surface-sky p-3.5 animate-screen-enter">
                  <p className="font-sans text-xs font-bold text-text-primary mb-0.5">Pertanyaan Obrolan Seru</p>
                  <p className="font-sans text-sm text-text-primary">{streamQuestion}</p>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              disabled={isStreaming || savingMemory || !streamStoryText}
              onClick={handleSaveToMemoryBook}
              className="w-full h-[60px] rounded-2xl bg-accent-tenang active:scale-[0.98] text-white font-sans text-base font-bold shrink-0 transition-all disabled:opacity-60"
            >
              {savingMemory ? 'Menyimpan...' : 'Simpan ke Buku Kita'}
            </button>

            {fallbackSheetOpen ? (
              <div
                className="absolute inset-0 z-40 flex flex-col justify-end bg-text-primary/25"
                onClick={() => setFallbackSheetOpen(false)}
              >
                <div
                  className="animate-bottom-sheet rounded-t-3xl bg-surface-card border-t border-border-soft p-5 flex flex-col gap-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-10 h-1 rounded-full bg-border-soft mx-auto" aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold text-text-primary text-center">
                    Wah, benda unik nih! Ini termasuk apa ya?
                  </h2>
                  <input
                    type="text"
                    value={customObjectName}
                    onChange={(e) => setCustomObjectName(e.target.value)}
                    placeholder="Atau tulis namanya di sini..."
                    className="w-full rounded-2xl bg-surface-base border border-border-soft px-4 py-3 font-sans text-sm text-text-primary focus:outline-none focus:border-accent-tenang"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    {FALLBACK_CATEGORIES.map((cat) => (
                      <button
                        key={cat.label}
                        type="button"
                        onClick={() => handleSelectFallbackCategory(cat.label)}
                        className="rounded-2xl bg-surface-base border border-border-soft p-3.5 flex items-center gap-2.5 text-left active:scale-95 transition-transform"
                      >
                        <span className="material-symbols-outlined text-xl text-accent-tenang" aria-hidden="true">
                          {cat.icon}
                        </span>
                        <span className="font-sans text-xs font-bold text-text-primary">{cat.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div
            key="beralih-cam"
            className="animate-screen-enter relative flex-1 flex flex-col justify-between p-3 bg-surface-base overflow-hidden"
          >
            <div className="relative flex-1 rounded-3xl overflow-hidden bg-emergency-surface flex items-center justify-center">
              {cameraReady ? (
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              ) : (
                <div className="p-6 flex flex-col items-center text-center gap-4 text-surface-card">
                  <img
                    src="/images/step_03_beralih.png"
                    alt="Kungkang memegang kamera"
                    className="w-32 h-auto object-contain"
                  />
                  <p className="font-sans text-sm text-border-soft max-w-xs leading-relaxed">
                    {cameraUnavailable
                      ? 'Ketuk tombol di bawah untuk memilih benda di sekitar atau unggah foto.'
                      : 'Menyiapkan jendela kamera belakang...'}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-full bg-surface-card/15 px-4 py-2 font-sans text-xs font-semibold text-surface-card"
                  >
                    Pilih Foto dari Perangkat
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handleUploadPhoto(e.target.files?.[0])}
                  />
                </div>
              )}

              <div className="absolute top-4 inset-x-0 flex justify-center px-4 pointer-events-none">
                <span className="rounded-full bg-surface-card/95 px-4 py-2 font-sans text-xs font-bold text-text-primary shadow-calm">
                  Foto 1 benda seru di dekatmu!
                </span>
              </div>

              <div className="absolute bottom-5 inset-x-0 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={handleShutterClick}
                  aria-label="Jepret benda nyata"
                  className="w-[76px] h-[76px] rounded-full bg-accent-ketuk border-4 border-surface-card shadow-calm flex items-center justify-center text-white active:scale-90 transition-transform"
                >
                  <span className="material-symbols-outlined text-3xl" aria-hidden="true">
                    photo_camera
                  </span>
                </button>
              </div>
            </div>

            {fallbackSheetOpen ? (
              <div
                className="absolute inset-0 z-40 flex flex-col justify-end bg-text-primary/25"
                onClick={() => setFallbackSheetOpen(false)}
              >
                <div
                  className="animate-bottom-sheet rounded-t-3xl bg-surface-card border-t border-border-soft p-5 flex flex-col gap-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-10 h-1 rounded-full bg-border-soft mx-auto" aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold text-text-primary text-center">
                    Wah, benda unik nih! Ini termasuk apa ya?
                  </h2>
                  <input
                    type="text"
                    value={customObjectName}
                    onChange={(e) => setCustomObjectName(e.target.value)}
                    placeholder="Atau tulis namanya di sini..."
                    className="w-full rounded-2xl bg-surface-base border border-border-soft px-4 py-3 font-sans text-sm text-text-primary focus:outline-none focus:border-accent-tenang"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    {FALLBACK_CATEGORIES.map((cat) => (
                      <button
                        key={cat.label}
                        type="button"
                        onClick={() => handleSelectFallbackCategory(cat.label)}
                        className="rounded-2xl bg-surface-base border border-border-soft p-3.5 flex items-center gap-2.5 text-left active:scale-95 transition-transform"
                      >
                        <span className="material-symbols-outlined text-xl text-accent-tenang" aria-hidden="true">
                          {cat.icon}
                        </span>
                        <span className="font-sans text-xs font-bold text-text-primary">{cat.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )
      ) : (
        <div key="simpan" className="flex-1 flex flex-col overflow-hidden bg-surface-base">
          <div className="px-5 pt-4">
            <div className="rounded-2xl bg-accent-tenang-soft p-3.5 text-center">
              <p className="font-sans text-xs font-bold text-text-primary leading-relaxed">
                Kenangan baru tersimpan! Sekarang yuk letakkan HP-nya dan lanjut main bareng Ibu.
              </p>
            </div>
          </div>
          <ScrapbookGallery
            memories={combinedMemories}
            title="Buku Kenangan Kita"
            subtitle="Ketuk foto untuk membaca ceritanya lagi"
          />
        </div>
      )}
    </MobileAppShell>
  );
}
