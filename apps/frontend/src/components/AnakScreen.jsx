'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnakBeralihView } from '@/components/AnakBeralihView';
import { AnakPairingView } from '@/components/AnakPairingView';
import { AnakRedaView } from '@/components/AnakRedaView';
import { DarkModeView } from '@/components/DarkModeView';
import { MobileAppShell } from '@/components/MobileAppShell';
import { subscribeToWebPush, syncExistingWebPush } from '@/components/PwaPushRegistrar';
import { ScrapbookGallery } from '@/components/ScrapbookSheet';
import { buildDummyStoryForCategory } from '@/lib/dummyStory';
import { playGentleChime } from '@/lib/gentleAudio';
import { triggerSoftHaptic } from '@/lib/haptics';
import { getFamilyKey, memoriesHeaders, setFamilyKey } from '@/lib/familyKey';
import { getSocket } from '@/lib/socket';
import { finalizeStory, parseStoryAndQuestion } from '@/lib/storyText';
import { detectDominantObject, preloadYoloModel } from '@/lib/yolo';
const MAX_PHOTO_SIDE = 720;
/**
 * Perkecil foto galeri (bisa 3-8 MB) jadi JPEG maks. 720 px (~100-200 KB)
 * agar sinkron Socket.IO & simpan kenangan tetap cepat di WiFi yang ramai.
 */
function compressImageToDataUrl(img) {
    try {
        const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
        canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx)
            return null;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return { canvas, dataUrl: canvas.toDataURL('image/jpeg', 0.75) };
    }
    catch {
        return null;
    }
}
export function AnakScreen({ embedded = false, externalCode, onStateChange }) {
    const router = useRouter();
    const [digits, setDigits] = useState(['', '', '', '']);
    const canvasRef = useRef(null);
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const fileInputRef = useRef(null);
    const prevPhaseRef = useRef('pairing');
    const roomCodeRef = useRef('');
    // Foto yang sudah terkirim lewat story:preview (tidak perlu dikirim ulang saat simpan)
    const previewPhotoRef = useRef(null);
    const onStateChangeRef = useRef(onStateChange);
    onStateChangeRef.current = onStateChange;
    const socketChannel = embedded ? 'anak-sim' : 'default';
    const storageKey = embedded ? 'slonest_sim_anak_code' : 'slonest_anak_code';
    const [joinError, setJoinError] = useState(null);
    const [joining, setJoining] = useState(false);
    const [pushStatus, setPushStatus] = useState('idle');
    const [pushNote, setPushNote] = useState('');
    // Fase 3 (Beralih) Camera + YOLOv8n + Streaming Story
    const [cameraReady, setCameraReady] = useState(false);
    const [mirrorCamera, setMirrorCamera] = useState(false);
    const [cameraUnavailable, setCameraUnavailable] = useState(false);
    const [capturedPhoto, setCapturedPhoto] = useState(null);
    const [fallbackSheetOpen, setFallbackSheetOpen] = useState(false);
    const [customObjectName, setCustomObjectName] = useState('');
    const [activeObjectName, setActiveObjectName] = useState(null);
    const [streamStoryText, setStreamStoryText] = useState('');
    const [streamQuestion, setStreamQuestion] = useState('');
    const [isStreaming, setIsStreaming] = useState(false);
    const [savingMemory, setSavingMemory] = useState(false);
    const [savedMemoryDone, setSavedMemoryDone] = useState(false);
    const saveLockRef = useRef(false);
    // Fase 4 (Simpan) Persistent PostgreSQL memories
    const [persistedMemories, setPersistedMemories] = useState([]);
    const [roomState, setRoomState] = useState({
        code: '',
        phase: 'pairing',
        ibuConnected: false,
        anakConnected: false,
        darkModeActive: false,
        darkAcked: false,
        negoUsed: false,
        negoRemainingSec: 0,
        redaRemainingSec: 120,
        settings: {
            redaDurationMin: 2,
            negoAllowed: true,
            localDetectionEnabled: true,
        },
        parentNote: 'Ibu mengajak istirahat sebentar. Tuntaskan satu tontonan dengan tenang.',
        lastEvent: '',
        currentStory: null,
        memories: [],
    });
    const stopCamera = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
        }
        setCameraReady(false);
        setMirrorCamera(false);
    }, []);
    const refreshPersistedMemories = useCallback(async () => {
        try {
            const res = await fetch('/api/memories', { cache: 'no-store', headers: memoriesHeaders(embedded) });
            if (!res.ok)
                return;
            const data = (await res.json());
            if (Array.isArray(data.memories)) {
                setPersistedMemories(data.memories);
            }
        }
        catch {
            // Ignore offline fetch failure
        }
    }, [embedded]);
    // Kunci keluarga dikirim server hanya ke HP yang berhasil pairing
    // Kalau izin notifikasi sudah pernah diberikan, perbarui langganan di server
    // secara diam-diam (keluarga terbaru & kunci server terbaru), tanpa dialog izin.
    const pushSyncingRef = useRef(false);
    const syncPush = useCallback(() => {
        if (pushSyncingRef.current)
            return;
        pushSyncingRef.current = true;
        syncExistingWebPush('anak', embedded)
            .then((result) => {
            if (result.ok) {
                setPushStatus('enabled');
                setPushNote('');
            }
        })
            .finally(() => {
            pushSyncingRef.current = false;
        });
    }, [embedded]);
    const adoptFamilyKey = useCallback((res) => {
        if (res?.familyKey) {
            setFamilyKey(res.familyKey, embedded);
            refreshPersistedMemories();
            syncPush();
        }
    }, [embedded, refreshPersistedMemories, syncPush]);
    const submitJoinCode = useCallback((code) => {
        if (!/^\d{4}$/.test(code)) {
            setJoinError('Masukkan 4 angka kode dari HP Ibu ya.');
            return;
        }
        setJoining(true);
        setJoinError(null);
        getSocket(socketChannel).emit('room:join', { code, role: 'anak' }, (res) => {
            setJoining(false);
            if (!res.ok || !res.state) {
                setJoinError(res.error || 'Kode belum cocok, coba cek lagi ya.');
                return;
            }
            triggerSoftHaptic(15);
            adoptFamilyKey(res);
            if (!embedded)
                window.sessionStorage.setItem(storageKey, code);
            setRoomState(res.state);
            onStateChange?.(res.state);
        });
    }, [embedded, onStateChange, adoptFamilyKey]);
    useEffect(() => {
        // Saat aplikasi dibuka: tampilkan "Nada Aktif" & segarkan langganan notifikasi
        if (getFamilyKey(embedded))
            syncPush();
    }, [embedded, syncPush]);
    useEffect(() => {
        refreshPersistedMemories();
        const socket = getSocket(socketChannel);
        const handleState = (next) => {
            if (next.phase === 'ketuk' && prevPhaseRef.current !== 'ketuk') {
                playGentleChime();
            }
            if (next.phase !== 'beralih') {
                stopCamera();
            }
            if (next.phase === 'connected' || next.phase === 'pairing') {
                saveLockRef.current = false;
                setSavedMemoryDone(false);
                setCapturedPhoto(null);
                setActiveObjectName(null);
                setStreamStoryText('');
                setStreamQuestion('');
                setFallbackSheetOpen(false);
                setCustomObjectName('');
            }
            if (next.phase === 'pairing' && !next.anakConnected && next.lastEvent === 'room:reset') {
                setDigits(['', '', '', '']);
                window.sessionStorage.removeItem(storageKey);
            }

            prevPhaseRef.current = next.phase;
            if (next.code)
                roomCodeRef.current = next.code;
            setRoomState(next);
            onStateChangeRef.current?.(next);
        };
        const handleNegoTick = ({ remainingSec }) => {
            setRoomState((prev) => ({ ...prev, negoRemainingSec: remainingSec }));
        };
        const handleRedaTick = ({ remainingSec }) => {
            setRoomState((prev) => ({ ...prev, redaRemainingSec: remainingSec }));
        };
        const handleMemoriesSync = (event) => {
            if (!event || !event.type) return;
            if (event.type === 'upsert' && event.story) {
                setPersistedMemories((prev) => [event.story, ...prev.filter((m) => m.id !== event.story.id)]);
            } else if (event.type === 'delete' && event.id) {
                setPersistedMemories((prev) => prev.filter((m) => m.id !== event.id));
            } else if (event.type === 'clear') {
                setPersistedMemories([]);
            }
        };
        socket.on('room:state', handleState);
        socket.on('nego:tick', handleNegoTick);
        socket.on('reda:tick', handleRedaTick);
        socket.on('memories:sync', handleMemoriesSync);
        // WiFi putus-sambung: setelah tersambung lagi, masuk ulang ke room yang sama
        const handleReconnect = () => {
            const code = roomCodeRef.current;
            if (!/^\d{4}$/.test(code))
                return;
            socket.emit('room:sync', { code, role: 'anak' }, (res) => {
                if (res?.ok && res.state)
                    handleState(res.state);
            });
        };
        socket.on('connect', handleReconnect);
        const savedCode = window.sessionStorage.getItem(storageKey);
        if (!externalCode && savedCode && /^\d{4}$/.test(savedCode)) {
            setDigits(savedCode.split(''));
            socket.emit('room:sync', { code: savedCode, role: 'anak' }, (res) => {
                if (res.ok && res.state) {
                    adoptFamilyKey(res);
                    handleState(res.state);
                }
            });
        }
        return () => {
            socket.off('room:state', handleState);
            socket.off('nego:tick', handleNegoTick);
            socket.off('reda:tick', handleRedaTick);
            socket.off('memories:sync', handleMemoriesSync);
            socket.off('connect', handleReconnect);
            stopCamera();
        };
    }, [socketChannel, storageKey, refreshPersistedMemories, stopCamera, adoptFamilyKey]);

    useEffect(() => {
        if (!externalCode || !/^\d{4}$/.test(externalCode))
            return;
        const socket = getSocket(socketChannel);
        setDigits(externalCode.split(''));
        window.sessionStorage.setItem(storageKey, externalCode);
        socket.emit('room:join', { code: externalCode, role: 'anak' }, (res) => {
            if (res.ok && res.state) {
                adoptFamilyKey(res);
                prevPhaseRef.current = res.state.phase;
                setRoomState(res.state);
                onStateChangeRef.current?.(res.state);
            }
        });
    }, [externalCode, socketChannel, storageKey, adoptFamilyKey]);
    // Fase 2 (Reda): Silent YOLOv8n preload + interactive calm leaf/ripple canvas
    useEffect(() => {
        if (roomState.phase !== 'reda')
            return;
        if (roomState.settings.localDetectionEnabled) {
            preloadYoloModel();
        }
        const canvas = canvasRef.current;
        if (!canvas)
            return;
        const ctx = canvas.getContext('2d');
        if (!ctx)
            return;
        const startedAt = Date.now();
        let animId = 0;
        const ripples = [];
        const leaves = [];
        const resize = () => {
            const rect = canvas.getBoundingClientRect();
            canvas.width = Math.max(1, rect.width);
            canvas.height = Math.max(1, rect.height);
        };
        resize();
        const spawnInteraction = (x, y) => {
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
        const onPointerMove = (e) => {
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
                ctx.strokeStyle = `rgba(71, 184, 129, ${rp.alpha})`;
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
            window.cancelAnimationFrame(animId);
            canvas.removeEventListener('pointerdown', onPointerMove);
            canvas.removeEventListener('pointermove', onPointerMove);
        };
    }, [roomState.phase, roomState.settings.localDetectionEnabled]);
    // Fase 3 (Beralih): Start rear camera when entering viewfinder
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
            const track = stream.getVideoTracks()[0];
            const facingMode = track?.getSettings?.().facingMode;
            setMirrorCamera(facingMode !== 'environment');
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.play().catch(() => {});
            }
            setCameraReady(true);
        })
            .catch(() => {
            if (!cancelled)
                setCameraUnavailable(true);
        });
        return () => {
            cancelled = true;
            stopCamera();
        };
    }, [roomState.phase, capturedPhoto, activeObjectName, stopCamera]);
    const handleDigitPress = useCallback((digit) => {
        setDigits((prev) => {
            const emptyIdx = prev.findIndex((d) => d === '');
            if (emptyIdx === -1)
                return prev;
            const next = [...prev];
            next[emptyIdx] = digit;
            setJoinError(null);
            return next;
        });
    }, []);
    const handleBackspace = useCallback(() => {
        setDigits((prev) => {
            const lastFilled = [...prev].reverse().findIndex((d) => d !== '');
            if (lastFilled === -1)
                return prev;
            const targetIdx = 3 - lastFilled;
            const next = [...prev];
            next[targetIdx] = '';
            setJoinError(null);
            return next;
        });
    }, []);
    const handleClearDigits = useCallback(() => {
        setDigits(['', '', '', '']);
        setJoinError(null);
    }, []);
    const handleEnablePush = async () => {
        triggerSoftHaptic();
        const result = await subscribeToWebPush(roomState.code, 'anak', embedded);
        if (result.ok) {
            setPushStatus('enabled');
            setPushNote('Nada ketukan lembut dari Ibu sudah aktif!');
        }
        else {
            setPushStatus('info');
            setPushNote(result.reason || 'Sinyal layar langsung tetap aktif.');
        }
    };
    const handleAdvanceToBeralih = () => {
        if (!roomState.code)
            return;
        getSocket(socketChannel).emit('phase:beralih', { code: roomState.code });
    };
    const handleRequestNego = () => {
        if (!roomState.code || roomState.negoUsed || !roomState.settings.negoAllowed)
            return;
        getSocket(socketChannel).emit('ketuk:nego', { code: roomState.code });
    };
    const streamStoryForObject = async (objectName, photoUrl) => {
        saveLockRef.current = false;
        setSavedMemoryDone(false);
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
                    if (done)
                        break;
                    fullRaw += decoder.decode(value, { stream: true });
                    const parsed = parseStoryAndQuestion(fullRaw, objectName);
                    setStreamStoryText(parsed.storyText);
                    if (fullRaw.search(/PERTANYAAN\s*:/i) !== -1) {
                        setStreamQuestion(parsed.chatQuestion);
                    }
                }
            }
        }
        catch {
            // Silent fallback
        }
        const finalParsed = fullRaw.trim()
            ? finalizeStory(fullRaw, objectName)
            : buildDummyStoryForCategory(objectName);
        setStreamStoryText(finalParsed.storyText);
        setStreamQuestion(finalParsed.chatQuestion);
        setIsStreaming(false);
        if (roomState.code) {
            previewPhotoRef.current = photoUrl;
            getSocket(socketChannel).emit('story:preview', {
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
        let snapshotUrl = '/landing/step_03_beralih.webp';
        let detectionSource = null;
        if (cameraReady && videoRef.current && videoRef.current.videoWidth > 0) {
            const canvas = document.createElement('canvas');
            canvas.width = 360;
            canvas.height =
                Math.round((videoRef.current.videoHeight / videoRef.current.videoWidth) * 360) || 480;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                if (mirrorCamera) {
                    ctx.save();
                    ctx.translate(canvas.width, 0);
                    ctx.scale(-1, 1);
                    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
                    ctx.restore();
                } else {
                    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
                }
                snapshotUrl = canvas.toDataURL('image/jpeg', 0.72);
                detectionSource = canvas;
            }
        }
        stopCamera();
        setCapturedPhoto(snapshotUrl);
        if (detectionSource && roomState.settings.localDetectionEnabled) {
            const result = await detectDominantObject(detectionSource);
            if (result.detected && result.label) {
                await streamStoryForObject(result.label, snapshotUrl);
                return;
            }
        }
        setFallbackSheetOpen(true);
    };
    const handleUploadPhoto = (file) => {
        if (!file)
            return;
        const reader = new FileReader();
        reader.onload = () => {
            const dataUrl = String(reader.result || '');
            const img = new Image();
            img.onload = async () => {
                const compact = compressImageToDataUrl(img);
                const photoUrl = compact?.dataUrl || dataUrl;
                setCapturedPhoto(photoUrl);
                if (roomState.settings.localDetectionEnabled) {
                    const result = await detectDominantObject(compact?.canvas || img);
                    if (result.detected && result.label) {
                        await streamStoryForObject(result.label, photoUrl);
                        return;
                    }
                }
                setFallbackSheetOpen(true);
            };
            img.onerror = () => {
                // Format tak terbaca browser (mis. HEIC): pakai ilustrasi, jangan kirim file mentah
                setCapturedPhoto('/landing/step_03_beralih.webp');
                setFallbackSheetOpen(true);
            };
            img.src = dataUrl;
        };
        reader.readAsDataURL(file);
    };
    const handleSelectFallbackCategory = async (category) => {
        triggerSoftHaptic();
        const chosen = customObjectName.trim() || category;
        await streamStoryForObject(chosen, capturedPhoto || '/landing/step_03_beralih.webp');
    };
    const handleSaveToMemoryBook = () => {
        if (saveLockRef.current || savingMemory || savedMemoryDone || !roomState.code || !activeObjectName || !streamStoryText)
            return;
        saveLockRef.current = true;
        triggerSoftHaptic(16);
        setSavingMemory(true);
        setSavedMemoryDone(true);
        const payload = {
            id: `story-${Date.now()}`,
            roomCode: roomState.code,
            objectName: activeObjectName,
            photoDataUrl: capturedPhoto || '/landing/step_04_simpan.webp',
            storyText: streamStoryText,
            chatQuestion: streamQuestion ||
                `Hal seru apa tentang ${activeObjectName.toLowerCase()} yang pengin diceritakan ke Ibu?`,
            createdAt: new Date().toISOString(),
        };
        setPersistedMemories((prev) => [payload, ...prev.filter((m) => m.id !== payload.id)]);
        setRoomState((prev) => ({
            ...prev,
            phase: 'simpan',
            currentStory: payload,
            lastEvent: 'story:synced',
        }));
        setSavingMemory(false);
        // Foto cukup dikirim sekali: server menyimpan ke database sekaligus mengabari HP Ibu.
        // Jika socket gagal / database error, simpan lewat HTTP sebagai cadangan.
        const socket = getSocket(socketChannel);
        const syncPayload = {
            id: payload.id,
            code: roomState.code,
            objectName: payload.objectName,
            storyText: payload.storyText,
            chatQuestion: payload.chatQuestion,
            createdAt: payload.createdAt,
        };
        const saveViaHttp = () => {
            fetch('/api/memories', {
                method: 'POST',
                headers: memoriesHeaders(embedded, { 'Content-Type': 'application/json' }),
                body: JSON.stringify(payload),
            }).catch(() => {
                // Proceed smoothly even if offline
            });
        };
        const emitSynced = (withPhoto) => {
            const body = withPhoto
                ? { ...syncPayload, photoDataUrl: payload.photoDataUrl }
                : { ...syncPayload, photoFromPreview: true };
            socket.timeout(15000).emit('story:synced', body, (err, res) => {
                if (!err && res?.needPhoto && !withPhoto) {
                    emitSynced(true);
                    return;
                }
                if (err || !res?.saved)
                    saveViaHttp();
            });
        };
        emitSynced(previewPhotoRef.current !== payload.photoDataUrl);
    };
    const handleBackFromReda = () => {
        if (!roomState.code) return;
        if (roomState.phase === 'reda') {
            getSocket(socketChannel).emit('phase:ketuk', { code: roomState.code, message: roomState.parentNote });
            return;
        }
        if (roomState.phase === 'ketuk' || roomState.phase === 'nego') {
            getSocket(socketChannel).emit('room:reset', { code: roomState.code, keepPaired: true });
            return;
        }
        getSocket(socketChannel).emit('room:reset', { code: roomState.code, keepPaired: false });
    };
    const handleBackToReda = () => {
        stopCamera();
        if (roomState.code) {
            getSocket(socketChannel).emit('phase:reda', { code: roomState.code });
        }
    };
    const handleBackToCamera = () => {
        saveLockRef.current = false;
        setSavedMemoryDone(false);
        setCapturedPhoto(null);
        setActiveObjectName(null);
        setStreamStoryText('');
        setStreamQuestion('');
        setFallbackSheetOpen(false);
    };
    const handleBackFromSimpan = () => {
        if (roomState.code) {
            getSocket(socketChannel).emit('phase:beralih', { code: roomState.code });
        }
    };
    const handleFinishSession = () => {
        if (roomState.code) {
            getSocket(socketChannel).emit('room:reset', { code: roomState.code, keepPaired: true });
        }
        if (!embedded) {
            router.push('/app');
        }
    };
    const isDark = roomState.darkModeActive || roomState.phase === 'emergency_dark';
    const combinedMemories = persistedMemories;
    if (isDark) {
        return (<MobileAppShell embedded={embedded} darkSurface surfaceClassName="bg-on-surface">
        <DarkModeView acked={roomState.darkAcked} onAcknowledge={() => {
                if (roomState.code) {
                    getSocket(socketChannel).emit('emergency:ack', { code: roomState.code });
                }
            }}/>
      </MobileAppShell>);
    }
    if (roomState.phase === 'pairing' || !roomState.anakConnected) {
        return (<MobileAppShell embedded={embedded} surfaceClassName="bg-surface">
        <AnakPairingView digits={digits} joining={joining} error={joinError} embedded={embedded} onDigitPress={handleDigitPress} onBackspace={handleBackspace} onClear={handleClearDigits} onSubmit={() => submitJoinCode(digits.join(''))}/>
      </MobileAppShell>);
    }
    if (roomState.phase === 'connected' ||
        roomState.phase === 'ketuk' ||
        roomState.phase === 'nego' ||
        roomState.phase === 'reda') {
        return (<MobileAppShell embedded={embedded} surfaceClassName="bg-mint-meadow-tint">
        <AnakRedaView phase={roomState.phase} roomCode={roomState.code} parentNote={roomState.parentNote} negoAllowed={roomState.settings.negoAllowed} negoUsed={roomState.negoUsed} negoRemainingSec={roomState.negoRemainingSec} redaRemainingSec={roomState.redaRemainingSec} pushStatus={pushStatus} pushNote={pushNote} canvasRef={canvasRef} onBack={handleBackFromReda} onEnablePush={handleEnablePush} onAdvanceToBeralih={handleAdvanceToBeralih} onRequestNego={handleRequestNego}/>
      </MobileAppShell>);
    }
    if (roomState.phase === 'beralih') {
        return (<MobileAppShell embedded={embedded} surfaceClassName="bg-sky-blue-tint">
        <AnakBeralihView cameraReady={cameraReady} mirrorCamera={mirrorCamera} cameraUnavailable={cameraUnavailable} localDetectionEnabled={roomState.settings.localDetectionEnabled} capturedPhoto={capturedPhoto} activeObjectName={activeObjectName} streamStoryText={streamStoryText} streamQuestion={streamQuestion} isStreaming={isStreaming} savingMemory={savingMemory} savedMemoryDone={savedMemoryDone} fallbackSheetOpen={fallbackSheetOpen} customObjectName={customObjectName} videoRef={videoRef} fileInputRef={fileInputRef} onBackToReda={handleBackToReda} onBackToCamera={handleBackToCamera} onShutterClick={handleShutterClick} onUploadPhoto={handleUploadPhoto} onOpenFallback={() => setFallbackSheetOpen(true)} onCloseFallback={() => { setFallbackSheetOpen(false); if (!activeObjectName) setCapturedPhoto(null); }} onCustomObjectNameChange={setCustomObjectName} onSelectCategory={handleSelectFallbackCategory} onSaveMemory={handleSaveToMemoryBook}/>
      </MobileAppShell>);
    }
    return (<MobileAppShell embedded={embedded} surfaceClassName="bg-surface">
      <ScrapbookGallery memories={combinedMemories} redaDurationMin={roomState.settings.redaDurationMin} eyebrow="Fase Simpan" title="Hebat, layar selesai tenang!" subtitle="Kenangan hari ini tersimpan rapi di perangkat." primaryActionLabel="Tutup Layar & Main Nyata" onPrimaryAction={handleFinishSession} onClose={handleBackFromSimpan}/>
    </MobileAppShell>);
}
