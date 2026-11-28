'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AnakScreen } from '@/components/AnakScreen';
import { IbuScreen } from '@/components/IbuScreen';
import { triggerSoftHaptic } from '@/lib/haptics';
import { getSocket, type RoomPhase, type RoomStatePayload } from '@/lib/socket';

const PHASE_STEPS: { id: string; label: string; match: RoomPhase[] }[] = [
  { id: '1', label: 'Pairing', match: ['pairing', 'connected'] },
  { id: '2', label: 'Ketuk', match: ['ketuk', 'nego'] },
  { id: '3', label: 'Reda', match: ['reda', 'emergency_dark'] },
  { id: '4', label: 'Beralih', match: ['beralih'] },
  { id: '5', label: 'Simpan', match: ['simpan'] },
];

export default function SimulasiPage() {
  const [simCode, setSimCode] = useState<string>('');
  const [autoPairedCode, setAutoPairedCode] = useState<string>('');
  const [activeMobileTab, setActiveMobileTab] = useState<'ibu' | 'anak'>('ibu');
  const [liveState, setLiveState] = useState<RoomStatePayload | null>(null);

  const handleStateChange = useCallback((next: RoomStatePayload) => {
    setLiveState(next);
    if (next.code) {
      setSimCode(next.code);
    }
  }, []);

  useEffect(() => {
    const socket = getSocket();
    const onState = (next: RoomStatePayload) => {
      setLiveState(next);
      if (next.code) setSimCode(next.code);
    };
    socket.on('room:state', onState);
    return () => {
      socket.off('room:state', onState);
    };
  }, []);

  const handleAutoPair = () => {
    if (!simCode) return;
    triggerSoftHaptic();
    setAutoPairedCode(simCode);
    getSocket().emit('room:join', { code: simCode, role: 'anak' });
  };

  const handleResetSession = () => {
    if (!simCode) return;
    triggerSoftHaptic();
    setAutoPairedCode('');
    getSocket().emit('room:reset', { code: simCode, keepPaired: false });
  };

  const currentPhase = liveState?.phase || 'pairing';
  const lastEventLabel = liveState?.lastEvent
    ? `${liveState.lastEvent} • tersinkron`
    : 'Socket.IO • siap';

  return (
    <div
      className="min-h-screen flex flex-col text-text-primary"
      style={{
        backgroundColor: '#F2F6F4',
        backgroundImage: 'radial-gradient(#C8D5CE 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* Thin Top Judge Bar */}
      <header className="h-16 bg-surface-card border-b border-border-soft px-4 md:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-full overflow-hidden bg-surface-base flex items-center justify-center">
              <img
                src="/images/logo-slonest.jpg"
                alt="Slonest"
                className="w-full h-full object-cover scale-[2.15] translate-y-1 mix-blend-multiply"
              />
            </div>
            <span className="font-display text-xl font-extrabold text-text-primary">Slonest</span>
          </Link>
          <span className="hidden sm:inline-flex rounded-full bg-surface-sky px-3 py-1 font-sans text-xs font-semibold text-text-primary">
            Mode Simulasi 2 Layar
          </span>
        </div>

        {/* Auto-Lit Phase Progress */}
        <nav aria-label="Progres fase" className="hidden xl:flex items-center gap-1.5">
          {PHASE_STEPS.map((step, idx) => {
            const isActive = step.match.includes(currentPhase);
            return (
              <div key={step.id} className="flex items-center gap-1.5">
                <span
                  className={`rounded-full px-3.5 py-1 font-sans text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-accent-tenang text-white'
                      : 'bg-surface-base text-text-secondary border border-border-soft'
                  }`}
                >
                  {step.label}
                </span>
                {idx < PHASE_STEPS.length - 1 ? (
                  <span className="text-text-muted text-xs" aria-hidden="true">
                    →
                  </span>
                ) : null}
              </div>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAutoPair}
            className="rounded-2xl bg-accent-tenang text-white px-3.5 py-2 font-sans text-xs font-bold hover:opacity-95 active:scale-95 transition-all"
          >
            Pasangkan Otomatis
          </button>
          <button
            type="button"
            onClick={handleResetSession}
            className="rounded-2xl bg-surface-base border border-border-soft text-text-secondary px-3.5 py-2 font-sans text-xs font-semibold hover:text-text-primary active:scale-95 transition-all"
          >
            Reset Sesi
          </button>
        </div>
      </header>

      {/* Narrow Screen Fallback Switcher */}
      <div className="lg:hidden flex justify-center gap-2 pt-4 px-4">
        <button
          type="button"
          onClick={() => setActiveMobileTab('ibu')}
          className={`rounded-full px-4 py-2 font-sans text-sm font-semibold ${
            activeMobileTab === 'ibu'
              ? 'bg-accent-ketuk text-white'
              : 'bg-surface-card text-text-secondary border border-border-soft'
          }`}
        >
          Layar Ibu
        </button>
        <button
          type="button"
          onClick={() => setActiveMobileTab('anak')}
          className={`rounded-full px-4 py-2 font-sans text-sm font-semibold ${
            activeMobileTab === 'anak'
              ? 'bg-accent-tenang text-white'
              : 'bg-surface-card text-text-secondary border border-border-soft'
          }`}
        >
          Layar Anak
        </button>
      </div>

      {/* Side-by-Side 9:19.5 Phone Mockups */}
      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center gap-6 lg:gap-4 p-4 md:p-6">
        {/* Left: Layar Ibu */}
        <div
          className={`flex flex-col items-center gap-2.5 ${
            activeMobileTab === 'ibu' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-surface-card border border-border-soft px-4 py-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-accent-ketuk" aria-hidden="true" />
            <span className="font-sans text-xs font-bold text-text-primary">Layar Ibu (/ibu)</span>
          </div>
          <div className="w-[360px] h-[740px] rounded-[40px] border-[8px] border-text-primary bg-surface-base overflow-hidden shadow-2xl relative flex flex-col">
            <div className="w-24 h-4 rounded-b-2xl bg-text-primary mx-auto shrink-0" aria-hidden="true" />
            <div className="flex-1 overflow-hidden">
              <IbuScreen embedded externalCode={simCode} onStateChange={handleStateChange} />
            </div>
          </div>
        </div>

        {/* Center Sync Pill */}
        <div className="hidden lg:flex flex-col items-center justify-center gap-2 px-1">
          <div className="w-12 border-t-2 border-dashed border-text-muted/60" aria-hidden="true" />
          <span className="rounded-full bg-surface-card border border-border-soft px-3.5 py-1.5 font-sans text-xs font-semibold text-text-primary whitespace-nowrap shadow-calm">
            {lastEventLabel}
          </span>
          <div className="w-12 border-t-2 border-dashed border-text-muted/60" aria-hidden="true" />
        </div>

        {/* Right: Layar Anak */}
        <div
          className={`flex flex-col items-center gap-2.5 ${
            activeMobileTab === 'anak' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-surface-card border border-border-soft px-4 py-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-accent-tenang" aria-hidden="true" />
            <span className="font-sans text-xs font-bold text-text-primary">Layar Anak (/anak)</span>
          </div>
          <div className="w-[360px] h-[740px] rounded-[40px] border-[8px] border-text-primary bg-surface-base overflow-hidden shadow-2xl relative flex flex-col">
            <div className="w-24 h-4 rounded-b-2xl bg-text-primary mx-auto shrink-0" aria-hidden="true" />
            <div className="flex-1 overflow-hidden">
              <AnakScreen embedded externalCode={autoPairedCode} onStateChange={handleStateChange} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
