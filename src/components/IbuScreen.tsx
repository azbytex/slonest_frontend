'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { MobileAppShell } from '@/components/MobileAppShell';
import { ScrapbookGallery } from '@/components/ScrapbookSheet';
import { triggerSoftHaptic } from '@/lib/haptics';
import { getSocket, type RoomPhase, type RoomStatePayload } from '@/lib/socket';

interface IbuScreenProps {
  embedded?: boolean;
  externalCode?: string;
  onStateChange?: (state: RoomStatePayload) => void;
}

const PHASE_BADGE: Record<RoomPhase, string> = {
  pairing: 'Pairing',
  connected: 'Siap Jeda',
  ketuk: 'Ketuk',
  nego: 'Nego 2M',
  reda: 'Reda',
  emergency_dark: 'Gelap Total',
  beralih: 'Beralih',
  simpan: 'Simpan',
};

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function IbuScreen({ embedded = false, externalCode, onStateChange }: IbuScreenProps) {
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
  const [copied, setCopied] = useState(false);
  const [showScrapbook, setShowScrapbook] = useState(false);
  const [persistedMemories, setPersistedMemories] = useState<RoomStatePayload['memories']>([]);
  const [holdProgress, setHoldProgress] = useState(0);
  const holdTimerRef = useRef<number | null>(null);

  const refreshPersistedMemories = async () => {
    try {
      const res = await fetch('/api/memories');
      if (!res.ok) return;
      const data = (await res.json()) as { memories?: RoomStatePayload['memories'] };
      if (Array.isArray(data.memories)) {
        setPersistedMemories(data.memories);
      }
    } catch {
      // Ignore offline fetch failure
    }
  };

  useEffect(() => {
    refreshPersistedMemories();
    const socket = getSocket();

    const handleState = (next: RoomStatePayload) => {
      if (next.phase === 'simpan') {
        refreshPersistedMemories();
      }
      setRoomState(next);
      onStateChange?.(next);
    };

    const handleTick = ({ remainingSec }: { remainingSec: number }) => {
      setRoomState((prev) => ({ ...prev, negoRemainingSec: remainingSec }));
    };

    socket.on('room:state', handleState);
    socket.on('nego:tick', handleTick);

    if (externalCode && /^\d{4}$/.test(externalCode)) {
      socket.emit('room:sync', { code: externalCode, role: 'ibu' }, (res) => {
        if (res.ok && res.state) handleState(res.state);
      });
    } else {
      const savedCode = !embedded ? window.sessionStorage.getItem('slonest_ibu_code') : null;
      if (savedCode && /^\d{4}$/.test(savedCode)) {
        socket.emit('room:sync', { code: savedCode, role: 'ibu' }, (res) => {
          if (res.ok && res.state) {
            handleState(res.state);
          } else {
            socket.emit('room:create', undefined, (createRes) => {
              if (createRes.ok && createRes.code && createRes.state) {
                if (!embedded) window.sessionStorage.setItem('slonest_ibu_code', createRes.code);
                handleState(createRes.state);
              }
            });
          }
        });
      } else {
        socket.emit('room:create', undefined, (res) => {
          if (res.ok && res.code && res.state) {
            if (!embedded) window.sessionStorage.setItem('slonest_ibu_code', res.code);
            handleState(res.state);
          }
        });
      }
    }

    return () => {
      socket.off('room:state', handleState);
      socket.off('nego:tick', handleTick);
    };
  }, [embedded, externalCode, onStateChange]);

  const handleCopyCode = async () => {
    if (!roomState.code) return;
    triggerSoftHaptic();
    try {
      await navigator.clipboard.writeText(roomState.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleKetukPelan = () => {
    if (!roomState.code) return;
    triggerSoftHaptic(16);
    getSocket().emit('phase:ketuk', {
      code: roomState.code,
      message: 'Sebentar lagi kita main bareng Ibu, yuk!',
    });

    fetch('/api/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomCode: roomState.code,
        title: 'Slonest — Sapaan Lembut Ibu',
        body: 'Sebentar lagi kita main bareng Ibu, yuk!',
        url: '/anak',
      }),
    }).catch(() => {
      // Best-effort push
    });
  };

  const handleGoReda = () => {
    if (!roomState.code) return;
    triggerSoftHaptic();
    getSocket().emit('phase:reda', { code: roomState.code });
  };

  const handleGoBeralih = () => {
    if (!roomState.code) return;
    triggerSoftHaptic();
    getSocket().emit('phase:beralih', { code: roomState.code });
  };

  const handleResetKeepPaired = () => {
    if (!roomState.code) return;
    triggerSoftHaptic();
    getSocket().emit('room:reset', { code: roomState.code, keepPaired: true });
  };

  const toggleEmergencyDark = (active: boolean) => {
    if (!roomState.code) return;
    triggerSoftHaptic(20);
    getSocket().emit('emergency:dark', { code: roomState.code, active });
  };

  const startHoldDark = () => {
    if (roomState.darkModeActive) return;
    if (holdTimerRef.current) window.clearInterval(holdTimerRef.current);
    const started = Date.now();
    holdTimerRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - started) / 900) * 100);
      setHoldProgress(pct);
      if (pct >= 100) {
        if (holdTimerRef.current) window.clearInterval(holdTimerRef.current);
        holdTimerRef.current = null;
        setHoldProgress(0);
        toggleEmergencyDark(true);
      }
    }, 30);
  };

  const cancelHoldDark = () => {
    if (holdTimerRef.current) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(0);
  };

  const isPaired = roomState.ibuConnected && roomState.anakConnected;
  const spacedCode = roomState.code ? roomState.code.split('').join(' ') : '• • • •';

  const combinedMemories = (() => {
    const map = new Map<string, RoomStatePayload['memories'][number]>();
    for (const m of roomState.memories) map.set(m.id, m);
    for (const m of persistedMemories) {
      if (!map.has(m.id)) map.set(m.id, m);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  })();

  if (showScrapbook) {
    return (
      <MobileAppShell embedded={embedded}>
        <ScrapbookGallery
          memories={combinedMemories}
          onClose={() => setShowScrapbook(false)}
          subtitle={`Tersimpan lokal untuk Ibu & Anak (${combinedMemories.length || 2} cerita)`}
        />
      </MobileAppShell>
    );
  }

  return (
    <MobileAppShell embedded={embedded}>
      <div className="relative flex-1 flex flex-col justify-between p-5 overflow-hidden bg-surface-base text-text-primary">
        {/* Zona A — Thin App Bar */}
        <header className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {!embedded ? (
              <Link
                href="/app"
                aria-label="Kembali ke pilih peran"
                className="w-9 h-9 rounded-full overflow-hidden bg-surface-card border border-border-soft flex items-center justify-center shrink-0"
              >
                <img
                  src="/images/logo-slonest.jpg"
                  alt="Slonest"
                  className="w-full h-full object-cover scale-[2.15] translate-y-1 mix-blend-multiply"
                />
              </Link>
            ) : null}

            <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-border-soft px-3 py-1.5 truncate">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isPaired ? 'bg-accent-tenang animate-calm-dot' : 'bg-text-muted'
                }`}
                aria-hidden="true"
              />
              <span className="font-sans text-xs font-semibold text-text-primary tabular-nums truncate">
                {isPaired ? `Terhubung • #${roomState.code}` : 'Menunggu HP Anak'}
              </span>
            </div>

            <span className="hidden xs:inline-flex rounded-full bg-surface-sky px-2.5 py-1 font-sans text-[11px] font-bold text-text-primary shrink-0">
              {PHASE_BADGE[roomState.phase]}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerSoftHaptic();
              setShowScrapbook(true);
            }}
            aria-label="Buka Buku Kenangan"
            className="inline-flex items-center gap-1.5 rounded-full bg-surface-card border border-border-soft px-3 py-2 font-sans text-xs font-semibold text-text-secondary hover:text-text-primary active:scale-95 transition-all min-h-[44px] shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              menu_book
            </span>
            <span>Buku ({combinedMemories.length})</span>
          </button>
        </header>

        {/* Zona B — Live View */}
        <main className="my-3 flex-1 flex flex-col justify-center overflow-hidden">
          {roomState.phase === 'pairing' || !isPaired ? (
            <div
              key="pairing"
              className="animate-screen-enter rounded-3xl bg-surface-card border border-border-soft shadow-calm p-6 flex flex-col items-center text-center gap-4"
            >
              <span className="inline-flex rounded-full bg-surface-sky px-3.5 py-1 font-sans text-xs font-semibold text-text-primary">
                Pairing 2 Perangkat
              </span>
              <p
                aria-label={`Kode room ${roomState.code}`}
                className="font-display text-[46px] font-extrabold leading-none tracking-[0.18em] text-text-primary tabular-nums py-1"
              >
                {spacedCode}
              </p>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-surface-base border border-border-soft px-4 py-2.5 font-sans text-sm font-semibold text-text-primary hover:bg-accent-tenang-soft active:scale-95 transition-all min-h-[48px]"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {copied ? 'check' : 'content_copy'}
                </span>
                <span>{copied ? 'Kode Tersalin' : 'Salin Kode 4 Digit'}</span>
              </button>
              <p className="font-sans text-sm text-text-secondary leading-relaxed max-w-xs">
                Buka Slonest di HP Anak, pilih Mode Anak, lalu masukkan kode ini.
              </p>
            </div>
          ) : roomState.darkModeActive || roomState.phase === 'emergency_dark' ? (
            <div
              key="dark"
              className="animate-screen-enter rounded-3xl bg-emergency-surface text-surface-card p-6 flex flex-col items-center text-center gap-3"
            >
              <span className="material-symbols-outlined text-3xl text-accent-tenang-soft" aria-hidden="true">
                bedtime
              </span>
              <h2 className="font-display text-2xl font-bold">Layar Anak Sedang Gelap Sunyi</h2>
              <p className="font-sans text-sm text-border-soft/85 leading-relaxed">
                Layar Anak gelap polos tanpa stimulasi agar Ibu bisa menenangkan secara langsung.
              </p>
            </div>
          ) : roomState.phase === 'connected' ? (
            <div
              key="connected"
              className="animate-screen-enter rounded-3xl bg-surface-card border border-border-soft shadow-calm p-6 flex flex-col items-center text-center gap-4"
            >
              <div className="w-28 h-28 rounded-3xl bg-surface-sky flex items-center justify-center p-2">
                <img
                  src="/images/step_01_ketuk.png"
                  alt="Kungkang Slonest siap mengirim sinyal jeda"
                  className="w-24 h-auto object-contain"
                />
              </div>
              <p className="font-sans text-base text-text-primary font-medium max-w-xs">
                Layar Anak terhubung. Ketuk pelan saat waktunya jeda.
              </p>
            </div>
          ) : roomState.phase === 'ketuk' ? (
            <div
              key="ketuk"
              className="animate-screen-enter rounded-3xl bg-surface-card border border-border-soft shadow-calm p-6 flex flex-col items-center text-center gap-3"
            >
              <span className="inline-flex rounded-full bg-accent-ketuk/15 text-accent-ketuk px-3.5 py-1 font-sans text-xs font-semibold">
                Ketukan lembut terkirim ke HP Anak
              </span>
              <img src="/images/step_01_ketuk.png" alt="Sinyal ketuk" className="w-28 h-auto object-contain" />
              <h2 className="font-display text-xl font-bold text-text-primary">Menunggu respon anak</h2>
              <p className="font-sans text-sm text-text-secondary max-w-xs">
                Anak dapat memilih &quot;Bentar Bu, 2 Menit Lagi&quot; atau langsung siap reda.
              </p>
            </div>
          ) : roomState.phase === 'nego' ? (
            <div
              key="nego"
              className="animate-screen-enter rounded-3xl bg-accent-tenang-soft border border-border-soft p-6 flex flex-col items-center text-center gap-3"
            >
              <span className="font-sans text-xs font-semibold text-accent-tenang">Hitung Mundur Sinkron</span>
              <p className="font-display text-[48px] font-bold leading-none text-text-primary tabular-nums">
                {formatCountdown(roomState.negoRemainingSec)}
              </p>
              <p className="font-sans text-sm font-medium text-text-primary max-w-xs">
                Anak memilih: Bentar Bu, 2 Menit Lagi (hak 1x terpakai)
              </p>
            </div>
          ) : roomState.phase === 'reda' ? (
            <div
              key="reda"
              className="animate-screen-enter rounded-3xl bg-surface-card border border-border-soft shadow-calm p-6 flex flex-col items-center text-center gap-4"
            >
              <div className="w-24 h-24 rounded-full bg-accent-tenang-soft flex items-center justify-center animate-calm-breathe">
                <img src="/images/step_02_reda.png" alt="Fase Reda" className="w-20 h-auto object-contain" />
              </div>
              <h2 className="font-display text-xl font-bold text-text-primary">
                Sedang menenangkan ritme layar anak...
              </h2>
              <p className="font-sans text-sm text-text-secondary max-w-xs">
                Ibu bisa mulai mendekat dan duduk di samping anak.
              </p>
            </div>
          ) : roomState.phase === 'beralih' ? (
            roomState.currentStory ? (
              <div
                key="beralih-live"
                className="animate-screen-enter rounded-3xl bg-surface-card border border-border-soft shadow-calm p-5 flex flex-col gap-3"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={roomState.currentStory.photoDataUrl}
                    alt={roomState.currentStory.objectName}
                    className="w-16 h-16 rounded-2xl object-cover border border-border-soft bg-surface-base shrink-0"
                  />
                  <div>
                    <span className="inline-flex rounded-full bg-accent-tenang-soft px-3 py-0.5 font-sans text-xs font-bold text-text-primary">
                      {roomState.currentStory.objectName}
                    </span>
                    <p className="font-sans text-xs text-text-muted mt-1">Anak sedang membaca cerita...</p>
                  </div>
                </div>
                <p className="font-story text-[16px] font-semibold leading-[1.6] text-text-primary line-clamp-4">
                  {roomState.currentStory.storyText}
                </p>
                <div className="rounded-2xl bg-surface-sky p-3.5">
                  <p className="font-sans text-xs font-bold text-text-primary mb-0.5">
                    Pertanyaan Obrolan untuk Ibu
                  </p>
                  <p className="font-sans text-sm text-text-primary">{roomState.currentStory.chatQuestion}</p>
                </div>
              </div>
            ) : (
              <div
                key="beralih-wait"
                className="animate-screen-enter rounded-3xl bg-surface-card border border-border-soft shadow-calm p-6 flex flex-col items-center text-center gap-4"
              >
                <div className="w-24 h-24 rounded-3xl bg-surface-sky flex items-center justify-center">
                  <img src="/images/step_03_beralih.png" alt="Fase Beralih" className="w-20 h-auto object-contain" />
                </div>
                <h2 className="font-display text-xl font-bold text-text-primary">
                  Menunggu anak memotret 1 benda...
                </h2>
                <p className="font-sans text-sm text-text-secondary max-w-xs">
                  Cerita mini dan pertanyaan obrolan akan tampil otomatis di sini.
                </p>
              </div>
            )
          ) : (
            <div
              key="simpan"
              className="animate-screen-enter rounded-3xl bg-surface-card border border-border-soft shadow-calm p-5 flex flex-col gap-3"
            >
              <div className="flex items-center gap-3">
                <img
                  src={roomState.currentStory?.photoDataUrl || '/images/step_04_simpan.png'}
                  alt={roomState.currentStory?.objectName || 'Benda Anak'}
                  className="w-16 h-16 rounded-2xl object-cover border border-border-soft bg-surface-base shrink-0"
                />
                <div>
                  <span className="inline-flex rounded-full bg-accent-tenang-soft px-3 py-0.5 font-sans text-xs font-bold text-text-primary">
                    {roomState.currentStory?.objectName || 'Cerita Tersimpan'}
                  </span>
                  <p className="font-sans text-xs text-accent-tenang font-semibold mt-1">
                    Tersimpan di Buku Kenangan!
                  </p>
                </div>
              </div>
              <p className="font-story text-[16px] font-semibold leading-[1.6] text-text-primary line-clamp-4">
                {roomState.currentStory?.storyText}
              </p>
              <div className="rounded-2xl bg-surface-sky p-3.5">
                <p className="font-sans text-xs font-bold text-text-primary mb-0.5">
                  Pertanyaan Obrolan untuk Ibu
                </p>
                <p className="font-sans text-sm text-text-primary">{roomState.currentStory?.chatQuestion}</p>
              </div>
            </div>
          )}
        </main>

        {/* Zona C — Thumb-Zone Controls */}
        <footer className="flex flex-col gap-2.5 shrink-0">
          {isPaired && !roomState.darkModeActive ? (
            <>
              {roomState.phase === 'connected' ? (
                <button
                  type="button"
                  onClick={handleKetukPelan}
                  className="w-full h-16 rounded-2xl bg-accent-ketuk hover:bg-accent-ketuk-hover active:scale-[0.98] text-white font-sans text-base font-bold flex items-center justify-center gap-2 transition-all duration-500 ease-out"
                >
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    waves
                  </span>
                  <span>Ketuk Pelan</span>
                </button>
              ) : null}

              {roomState.phase === 'ketuk' || roomState.phase === 'nego' ? (
                <button
                  type="button"
                  onClick={handleGoReda}
                  className="w-full h-16 rounded-2xl bg-accent-tenang active:scale-[0.98] text-white font-sans text-base font-bold flex items-center justify-center transition-transform"
                >
                  <span>Lanjut ke Fase Reda</span>
                </button>
              ) : null}

              {roomState.phase === 'reda' ? (
                <button
                  type="button"
                  onClick={handleGoBeralih}
                  className="w-full h-16 rounded-2xl bg-accent-tenang active:scale-[0.98] text-white font-sans text-base font-bold flex items-center justify-center transition-transform"
                >
                  <span>Lanjut ke Kamera (Beralih)</span>
                </button>
              ) : null}

              {roomState.phase === 'beralih' ? (
                <button
                  type="button"
                  onClick={handleResetKeepPaired}
                  className="w-full h-14 rounded-2xl bg-surface-card border border-border-soft text-text-secondary font-sans text-sm font-semibold active:scale-[0.98] transition-transform"
                >
                  Kembali ke Siap Jeda
                </button>
              ) : null}

              {roomState.phase === 'simpan' ? (
                <button
                  type="button"
                  onClick={handleResetKeepPaired}
                  className="w-full h-16 rounded-2xl bg-accent-tenang active:scale-[0.98] text-white font-sans text-base font-bold flex items-center justify-center transition-transform"
                >
                  <span>Selesai Bermain (Sesi Baru)</span>
                </button>
              ) : null}
            </>
          ) : null}

          {isPaired ? (
            roomState.darkModeActive || roomState.phase === 'emergency_dark' ? (
              <button
                type="button"
                onClick={() => toggleEmergencyDark(false)}
                className="w-full h-14 rounded-2xl bg-accent-tenang active:scale-[0.98] text-white font-sans text-sm font-bold flex items-center justify-center gap-2 transition-transform"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  wb_sunny
                </span>
                <span>Kembalikan Layar</span>
              </button>
            ) : (
              <button
                type="button"
                onPointerDown={startHoldDark}
                onPointerUp={cancelHoldDark}
                onPointerLeave={cancelHoldDark}
                onPointerCancel={cancelHoldDark}
                onClick={() => {
                  if (holdProgress === 0) startHoldDark();
                }}
                className="relative overflow-hidden w-full h-14 rounded-2xl bg-emergency-surface text-border-soft font-sans text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
                title="Tahan 1 detik untuk mengaktifkan Mode Gelap Total"
              >
                <span
                  className="absolute inset-y-0 left-0 bg-accent-ketuk/40 transition-all duration-75"
                  style={{ width: `${holdProgress}%` }}
                  aria-hidden="true"
                />
                <span className="relative z-10 material-symbols-outlined text-[19px]" aria-hidden="true">
                  bedtime
                </span>
                <span className="relative z-10">
                  {holdProgress > 0 ? 'Terus tahan sebentar...' : 'Mode Gelap Total (Tahan 1 dtk)'}
                </span>
              </button>
            )
          ) : null}
        </footer>
      </div>
    </MobileAppShell>
  );
}
