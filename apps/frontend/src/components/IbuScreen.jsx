'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IbuPairingView } from '@/components/IbuPairingView';
import { IbuSettingsView } from '@/components/IbuSettingsView';
import { MobileAppShell } from '@/components/MobileAppShell';
import { BukuKenanganView } from '@/components/BukuKenanganView';
import { triggerSoftHaptic } from '@/lib/haptics';
import { ensureFamilyKey, memoriesHeaders, setFamilyKey } from '@/lib/familyKey';
import { getSocket } from '@/lib/socket';
const pendingRoomCreates = new Map();
function formatCountdown(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
export function IbuScreen({ embedded = false, externalCode, onStateChange }) {
    const router = useRouter();
    const [view, setView] = useState('pairing');
    const autoEnteredControlRef = useRef(false);
    const activeCodeRef = useRef('');
    const onStateChangeRef = useRef(onStateChange);
    onStateChangeRef.current = onStateChange;
    const socketChannel = embedded ? 'ibu-sim' : 'default';
    const storageKey = embedded ? 'slonest_sim_ibu_code' : 'slonest_ibu_code';
    const [roomState, setRoomState] = useState({
        code: '',
        phase: 'pairing',
        ibuConnected: false,
        anakConnected: false,
        darkModeActive: false,
        darkAcked: false,
        darkStartedAt: null,
        darkAckedAt: null,
        darkReminderCount: 0,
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
    const [copied, setCopied] = useState(false);
    const [persistedMemories, setPersistedMemories] = useState([]);
    // Hasil kirim notifikasi ke HP Anak (dilaporkan server setelah Ketuk / Mode Gelap)
    const [pushInfo, setPushInfo] = useState(null);
    const pushInfoTimerRef = useRef(null);
    // Jam untuk status Mode Gelap ("anak belum merespons · X menit")
    const [nowTick, setNowTick] = useState(() => Date.now());
    const darkWaiting = Boolean(roomState.darkModeActive && !roomState.darkAcked && roomState.darkStartedAt);
    useEffect(() => {
        if (!darkWaiting)
            return undefined;
        setNowTick(Date.now());
        const id = window.setInterval(() => setNowTick(Date.now()), 15000);
        return () => window.clearInterval(id);
    }, [darkWaiting]);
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
    useEffect(() => {
        refreshPersistedMemories();
        const socket = getSocket(socketChannel);
        let mounted = true;
        const handleState = (next) => {
            if (!mounted)
                return;
            if (next.code) {
                activeCodeRef.current = next.code;
                window.sessionStorage.setItem(storageKey, next.code);
            }
            if (next.currentStory && next.lastEvent === 'story:synced') {
                setPersistedMemories((prev) => [next.currentStory, ...prev.filter((m) => m.id !== next.currentStory.id)]);
            }
            if (next.anakConnected && (next.lastEvent === 'room:join' || !autoEnteredControlRef.current)) {
                autoEnteredControlRef.current = true;
                setView((prev) => (prev === 'pairing' ? 'control' : prev));
            }
            if (!next.anakConnected && next.phase === 'pairing') {
                autoEnteredControlRef.current = false;
            }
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
        const handlePushResult = (result) => {
            if (!result)
                return;
            let text;
            let tone = 'ok';
            if (!result.configured) {
                text = 'Notifikasi belum diaktifkan di server, sinyal hanya tampil di layar Slonest.';
                tone = 'warn';
            }
            else if (result.sent > 0) {
                text = result.kind === 'gelap'
                    ? 'Notifikasi mode gelap terkirim ke HP Anak.'
                    : 'Notifikasi ketukan terkirim ke HP Anak.';
            }
            else {
                text = 'HP Anak belum mengaktifkan notifikasi. Minta anak ketuk "Aktifkan Nada" di layar Slonest.';
                tone = 'warn';
            }
            setPushInfo({ text, tone });
            window.clearTimeout(pushInfoTimerRef.current);
            pushInfoTimerRef.current = window.setTimeout(() => setPushInfo(null), 6000);
        };
        socket.on('push:result', handlePushResult);
        const handleDarkReminder = ({ count }) => {
            setRoomState((prev) => ({ ...prev, darkReminderCount: count }));
        };
        socket.on('dark:reminder', handleDarkReminder);
        // WiFi putus-sambung: setelah tersambung lagi, masuk ulang ke room yang sama
        const handleReconnect = () => {
            const code = activeCodeRef.current;
            if (!/^\d{4}$/.test(code))
                return;
            socket.emit('room:sync', { code, role: 'ibu' }, (res) => {
                if (res?.ok && res.state)
                    handleState(res.state);
            });
        };
        socket.on('connect', handleReconnect);

        const createFreshRoomOnce = () => {
            if (pendingRoomCreates.has(socketChannel)) {
                return pendingRoomCreates.get(socketChannel);
            }
            const p = new Promise((resolve) => {
                socket.emit('room:create', { familyKey: ensureFamilyKey(embedded) }, (createRes) => {
                    if (createRes?.familyKey)
                        setFamilyKey(createRes.familyKey, embedded);
                    resolve(createRes);
                });
            }).finally(() => {
                window.setTimeout(() => {
                    if (pendingRoomCreates.get(socketChannel) === p) {
                        pendingRoomCreates.delete(socketChannel);
                    }
                }, 800);
            });
            pendingRoomCreates.set(socketChannel, p);
            return p;
        };

        const initRoom = async () => {
            const preferred = externalCode && /^\d{4}$/.test(externalCode)
                ? externalCode
                : window.sessionStorage.getItem(storageKey);
            if (preferred && /^\d{4}$/.test(preferred)) {
                socket.emit('room:sync', { code: preferred, role: 'ibu' }, async (res) => {
                    if (!mounted)
                        return;
                    if (res.ok && res.state) {
                        handleState(res.state);
                    }
                    else {
                        const createRes = await createFreshRoomOnce();
                        if (mounted && createRes?.ok && createRes.state) {
                            handleState(createRes.state);
                        }
                    }
                });
            }
            else {
                const createRes = await createFreshRoomOnce();
                if (mounted && createRes?.ok && createRes.state) {
                    handleState(createRes.state);
                }
            }
        };
        initRoom();

        return () => {
            mounted = false;
            socket.off('room:state', handleState);
            socket.off('nego:tick', handleNegoTick);
            socket.off('reda:tick', handleRedaTick);
            socket.off('memories:sync', handleMemoriesSync);
            socket.off('push:result', handlePushResult);
            socket.off('dark:reminder', handleDarkReminder);
            socket.off('connect', handleReconnect);
            window.clearTimeout(pushInfoTimerRef.current);
        };
    }, [socketChannel, storageKey, refreshPersistedMemories]);
    const handleCopyCode = async () => {
        if (!roomState.code)
            return;
        triggerSoftHaptic();
        try {
            await navigator.clipboard.writeText(roomState.code);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
        }
        catch {
            // Ignore clipboard failures
        }
    };
    const handleRegenerateCode = () => {
        pendingRoomCreates.delete(socketChannel);
        autoEnteredControlRef.current = false;
        getSocket(socketChannel).emit('room:create', { familyKey: ensureFamilyKey(embedded) }, (res) => {
            if (res?.familyKey)
                setFamilyKey(res.familyKey, embedded);
            if (res.ok && res.code && res.state) {
                if (!embedded)
                    window.sessionStorage.setItem(storageKey, res.code);
                setRoomState(res.state);
                onStateChange?.(res.state);
            }
        });
    };
    const handleKetukJeda = () => {
        if (!roomState.code)
            return;
        triggerSoftHaptic(16);
        // Server otomatis mengirim notifikasi ke HP Anak & melaporkan hasilnya (push:result)
        getSocket(socketChannel).emit('phase:ketuk', {
            code: roomState.code,
            message: 'Ibu mengajak istirahat sebentar. Tuntaskan satu tontonan dengan tenang.',
        });
    };
    const handlePrimaryCircleAction = () => {
        if (!roomState.code)
            return;
        if (roomState.darkModeActive || roomState.phase === 'emergency_dark') {
            toggleEmergencyDark(false);
            return;
        }
        if (roomState.phase === 'pairing' || roomState.phase === 'connected') {
            handleKetukJeda();
            return;
        }
        if (roomState.phase === 'ketuk' || roomState.phase === 'nego') {
            triggerSoftHaptic();
            getSocket(socketChannel).emit('phase:reda', { code: roomState.code });
            return;
        }
        if (roomState.phase === 'reda') {
            triggerSoftHaptic();
            getSocket(socketChannel).emit('phase:beralih', { code: roomState.code });
            return;
        }
        triggerSoftHaptic();
        getSocket(socketChannel).emit('room:reset', { code: roomState.code, keepPaired: true });
    };
    const toggleEmergencyDark = (active) => {
        if (!roomState.code)
            return;
        triggerSoftHaptic(20);
        getSocket(socketChannel).emit('emergency:dark', { code: roomState.code, active });
    };
    const handleSaveSettings = (nextSettings) => {
        if (!roomState.code)
            return;
        getSocket(socketChannel).emit('room:settings', { code: roomState.code, settings: nextSettings }, (res) => {
            if (res.ok && res.state) {
                setRoomState(res.state);
                onStateChange?.(res.state);
            }
        });
    };
    const handleDisconnect = () => {
        if (roomState.code) {
            getSocket(socketChannel).emit('room:reset', { code: roomState.code, keepPaired: false });
        }
        if (!embedded) {
            window.sessionStorage.removeItem(storageKey);
            router.push('/app');
        }
        else {
            autoEnteredControlRef.current = false;
            setView('pairing');
        }
    };
    const combinedMemories = persistedMemories;
    if (view === 'pairing') {
        return (<MobileAppShell embedded={embedded} surfaceClassName="bg-surface">
        <IbuPairingView code={roomState.code} anakConnected={roomState.anakConnected} copied={copied} embedded={embedded} onCopyCode={handleCopyCode} onRegenerateCode={handleRegenerateCode} onEnterControl={() => setView('control')}/>
      </MobileAppShell>);
    }
    if (view === 'settings') {
        return (<MobileAppShell embedded={embedded} surfaceClassName="bg-surface">
        <IbuSettingsView settings={roomState.settings} embedded={embedded} onFamilyKeyRestored={() => { handleRegenerateCode(); refreshPersistedMemories(); }} onBack={() => setView('control')} onSave={handleSaveSettings} onDisconnect={handleDisconnect}/>
      </MobileAppShell>);
    }
    if (view === 'scrapbook') {
        return (<MobileAppShell embedded={embedded} surfaceClassName="bg-surface">
        <BukuKenanganView embedded={embedded} memories={combinedMemories} onBack={() => setView('control')} onRefresh={refreshPersistedMemories} onDeleteMemory={(id) => { if (roomState.code) { getSocket(socketChannel).emit('memory:delete', { code: roomState.code, id }); } setPersistedMemories((prev) => prev.filter((m) => m.id !== id)); }} onClearAll={() => { if (roomState.code) { getSocket(socketChannel).emit('memory:clear', { code: roomState.code }); } setPersistedMemories([]); }}/>
      </MobileAppShell>);
    }
    const isDark = roomState.darkModeActive || roomState.phase === 'emergency_dark';
    const phase = roomState.phase;
    const statusConfig = (() => {
        if (isDark) {
            return {
                headline: 'Mode Gelap Total Aktif',
                subcopy: roomState.darkAcked
                    ? 'Si kecil sudah menekan Mengerti, Selamat Malam.'
                    : 'Notifikasi terus mengingatkan HP Anak sampai si kecil menekan "Mengerti".',
                circleBg: 'bg-on-surface',
                haloBg: 'bg-on-surface/15',
                circleLabel: 'Buka Layar',
                badgeText: 'Gelap Total',
                badgeClass: 'text-on-surface',
                stepLevel: 2,
            };
        }
        if (phase === 'ketuk') {
            return {
                headline: 'Sinyal ketukan terkirim',
                subcopy: 'Menunggu respons si kecil di layar anak.',
                circleBg: 'bg-mint-meadow',
                haloBg: 'bg-mint-meadow/20',
                circleLabel: 'Lanjut Reda',
                badgeText: 'Ketuk',
                badgeClass: 'text-warm-coral',
                stepLevel: 1,
            };
        }
        if (phase === 'nego') {
            return {
                headline: `Nego ${formatCountdown(roomState.negoRemainingSec)}`,
                subcopy: 'Anak meminta tambahan 2 menit yang tenang.',
                circleBg: 'bg-mint-meadow',
                haloBg: 'bg-mint-meadow/20',
                circleLabel: 'Lanjut Reda',
                badgeText: 'Nego 2M',
                badgeClass: 'text-on-butter-yellow-tint',
                stepLevel: 1,
            };
        }
        if (phase === 'reda') {
            return {
                headline: `Reda ${formatCountdown(roomState.redaRemainingSec)}`,
                subcopy: 'Ibu bisa mulai duduk tenang di samping anak.',
                circleBg: 'bg-sky-blue',
                haloBg: 'bg-sky-blue/20',
                circleLabel: 'Foto Benda',
                badgeText: 'Reda',
                badgeClass: 'text-sage-green',
                stepLevel: 2,
            };
        }
        if (phase === 'beralih') {
            return {
                headline: 'Fase Beralih aktif',
                subcopy: 'Menunggu foto benda nyata & cerita mini tersinkron.',
                circleBg: 'bg-sage-green',
                haloBg: 'bg-sage-green/20',
                circleLabel: 'Sesi Baru',
                badgeText: 'Beralih',
                badgeClass: 'text-sky-blue',
                stepLevel: 3,
            };
        }
        if (phase === 'simpan') {
            return {
                headline: 'Kenangan Tersimpan!',
                subcopy: 'Yuk lanjut ngobrol hangat pakai pertanyaan di bawah.',
                circleBg: 'bg-sage-green',
                haloBg: 'bg-sage-green/20',
                circleLabel: 'Sesi Baru',
                badgeText: 'Simpan',
                badgeClass: 'text-sage-green',
                stepLevel: 4,
            };
        }
        return {
            headline: 'Siap mengajak jeda pelan',
            subcopy: 'Kirim sinyal jeda tanpa memblokir paksa.',
            circleBg: 'bg-warm-coral',
            haloBg: 'bg-warm-coral/20',
            circleLabel: 'Ketuk Jeda',
            badgeText: roomState.anakConnected ? 'Terhubung' : 'Menunggu Anak',
            badgeClass: roomState.anakConnected
                ? 'text-sage-green'
                : 'text-on-surface-muted',
            stepLevel: 0,
        };
    })();
    return (<MobileAppShell embedded={embedded} surfaceClassName="bg-surface">
      <div className="flex-1 bg-surface flex flex-col justify-between px-gutter-lg py-7 gap-gutter-md overflow-hidden animate-screen-enter">
        {/* Top Bar (Chevron back to pairing + Buku & Settings) */}
        <header className="flex items-center justify-between shrink-0">
          <button type="button" onClick={() => {
            triggerSoftHaptic();
            setView('pairing');
        }} aria-label="Lihat kode sambung" className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-on-surface hover:bg-surface-soft transition-colors duration-state-change">
            <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
              chevron_left
            </span>
          </button>

          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => {
            triggerSoftHaptic();
            setView('scrapbook');
        }} aria-label="Buka Buku Kenangan" className="h-9 rounded-full bg-surface-soft border border-on-surface/10 px-3 inline-flex items-center gap-1.5 font-body text-label-sm text-on-surface hover:bg-surface-soft/80 transition-colors">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                menu_book
              </span>
              <span className="tabular-nums">{combinedMemories.length}</span>
            </button>

            <button type="button" onClick={() => {
            triggerSoftHaptic();
            setView('settings');
        }} aria-label="Buka pengaturan Mode Ibu" className="w-10 h-10 -mr-2 rounded-full inline-flex items-center justify-center text-on-surface hover:bg-surface-soft transition-colors duration-state-change">
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                settings
              </span>
            </button>
          </div>
        </header>

        {/* Main Center: Sloth, Headline, Big Circular Action, Mode Gelap Switch */}
        <main className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-md py-1 overflow-y-auto">
          <div className="flex flex-col items-center gap-gutter-xs">
            <div className="w-28 h-28 rounded-full bg-surface overflow-hidden flex items-center justify-center p-1 mb-1">
              <img src="/images/sloth_nest_avatar.png" alt="Maskot Kukang Slonest" className="w-full h-full object-cover scale-[1.05] mix-blend-multiply"/>
            </div>
            <h1 className="font-headline text-headline-lg-mobile text-on-surface tabular-nums">
              {statusConfig.headline}
            </h1>
            <p className="font-body text-body-md text-on-surface-muted max-w-xs">
              {statusConfig.subcopy}
            </p>
          </div>

          {/* Big Circular Button */}
          <div className={`rounded-full ${statusConfig.haloBg} p-2.5 inline-flex transition-colors`}>
            <button type="button" onClick={handlePrimaryCircleAction} className={`w-40 h-40 rounded-full ${statusConfig.circleBg} text-white flex flex-col items-center justify-center gap-1.5 transition-all duration-state-change hover:scale-[1.03] active:scale-[0.96]`}>
              {statusConfig.circleLabel === 'Ketuk Jeda' ? (<svg className="w-9 h-9 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 6V3m0 14v-6a2 2 0 1 1 4 0v4.5l3.6.7a2 2 0 0 1 1.6 2.2l-.5 3.6H9.8L6.5 16.5a1.8 1.8 0 0 1 2.5-2.5z"/>
                  <path d="M5.5 6.5a5 5 0 0 1 7 0"/>
                </svg>) : (<span className="material-symbols-outlined text-4xl" aria-hidden="true">
                  {statusConfig.circleLabel === 'Buka Layar'
                ? 'wb_sunny'
                : statusConfig.circleLabel === 'Foto Benda'
                    ? 'photo_camera'
                    : statusConfig.circleLabel === 'Sesi Baru'
                        ? 'refresh'
                        : 'spa'}
                </span>)}
              <span className="font-headline text-headline-sm text-white">
                {statusConfig.circleLabel}
              </span>
            </button>
          </div>

          {/* Emergency Toggle Pill: Mode Gelap Total */}
          <button type="button" role="switch" aria-checked={isDark} onClick={() => toggleEmergencyDark(!isDark)} className="w-full rounded-full bg-surface border border-on-surface/15 pl-5 pr-3 py-2.5 flex items-center justify-between gap-gutter-md transition-colors duration-state-change">
            <span className="font-headline text-label-lg text-on-surface">
              Mode Gelap Total
            </span>
            <span className={`w-12 h-7 rounded-full p-1 inline-flex items-center transition-colors duration-state-change ${isDark ? 'bg-sage-green' : 'bg-on-surface/15'}`}>
              <span className={`w-5 h-5 rounded-full bg-surface transition-transform duration-state-change ${isDark ? 'translate-x-5' : 'translate-x-0'}`}/>
            </span>
          </button>

          {isDark && roomState.darkStartedAt ? (() => {
                const minutesSince = (from, to) => Math.max(0, Math.floor((to - from) / 60000));
                const fmt = (m) => (m < 1 ? 'kurang dari 1 menit' : `${m} menit`);
                if (roomState.darkAcked) {
                    const took = minutesSince(roomState.darkStartedAt, roomState.darkAckedAt || roomState.darkStartedAt);
                    return (<p role="status" className="w-full rounded-2xl px-4 py-2.5 font-body text-label-sm bg-mint-meadow-tint text-on-mint-meadow-tint">
                    Si kecil sudah menekan "Mengerti" setelah {fmt(took)}.
                  </p>);
                }
                const waited = minutesSince(roomState.darkStartedAt, nowTick);
                return (<div role="status" className="w-full rounded-2xl px-4 py-2.5 font-body text-label-sm bg-warm-coral-tint text-on-warm-coral-tint flex flex-col gap-0.5 text-left">
                  <span className="font-semibold">Anak belum merespons · {fmt(waited)}</span>
                  {roomState.darkReminderCount > 0 ? (<span>Pengingat terkirim {roomState.darkReminderCount}× ke HP Anak.</span>) : null}
                  {waited >= 3 ? (<span>Mungkin saatnya menghampiri si kecil dan mengajaknya bicara.</span>) : null}
                </div>);
            })() : null}

          {pushInfo ? (<p role="status" className={`w-full rounded-2xl px-4 py-2 font-body text-label-sm ${pushInfo.tone === 'ok' ? 'bg-mint-meadow-tint text-on-mint-meadow-tint' : 'bg-warm-coral-tint text-on-warm-coral-tint'}`}>
              {pushInfo.text}
            </p>) : null}
        </main>

        {/* Bottom 4-Phase Progress Indicator + Synced Story Preview */}
        <footer className="w-full flex flex-col gap-gutter-xs pb-1 shrink-0">
          <div className="flex items-center justify-between">
            <span className="font-body text-label-sm text-on-surface-muted">Fase Transisi</span>
            <span className={`font-body text-label-sm ${statusConfig.badgeClass}`}>
              {statusConfig.badgeText}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-gutter-xs" aria-label="Indikator 4 fase">
            <span className={`h-1.5 rounded-full transition-colors ${statusConfig.stepLevel >= 1 ? 'bg-warm-coral' : 'bg-on-surface/10'}`}/>
            <span className={`h-1.5 rounded-full transition-colors ${statusConfig.stepLevel >= 2 ? 'bg-mint-meadow' : 'bg-on-surface/10'}`}/>
            <span className={`h-1.5 rounded-full transition-colors ${statusConfig.stepLevel >= 3 ? 'bg-sky-blue' : 'bg-on-surface/10'}`}/>
            <span className={`h-1.5 rounded-full transition-colors ${statusConfig.stepLevel >= 4 ? 'bg-sage-green' : 'bg-on-surface/10'}`}/>
          </div>
        </footer>
      </div>
    </MobileAppShell>);
}
