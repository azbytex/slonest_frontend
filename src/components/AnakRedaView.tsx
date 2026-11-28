'use client';

import type { RefObject } from 'react';
import { triggerSoftHaptic } from '@/lib/haptics';
import type { RoomPhase } from '@/lib/socket';

interface AnakRedaViewProps {
  phase: RoomPhase;
  roomCode: string;
  parentNote: string;
  negoAllowed: boolean;
  negoUsed: boolean;
  negoRemainingSec: number;
  redaRemainingSec: number;
  pushStatus: 'idle' | 'enabled' | 'info';
  pushNote: string;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  onEnablePush: () => void;
  onAdvanceToBeralih: () => void;
  onRequestNego: () => void;
}

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AnakRedaView({
  phase,
  roomCode,
  parentNote,
  negoAllowed,
  negoUsed,
  negoRemainingSec,
  redaRemainingSec,
  pushStatus,
  pushNote,
  canvasRef,
  onEnablePush,
  onAdvanceToBeralih,
  onRequestNego,
}: AnakRedaViewProps) {
  const isStandby = phase === 'connected';
  const isNego = phase === 'nego';
  const displaySec = isNego ? negoRemainingSec : redaRemainingSec;

  return (
    <div className="relative flex-1 bg-mint-meadow-tint text-on-mint-meadow-tint flex flex-col justify-between px-gutter-lg py-8 gap-gutter-md overflow-hidden animate-screen-enter">
      {/* Gentle Ripple Touch Canvas in Reda */}
      {phase === 'reda' ? (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 w-full h-full touch-none pointer-events-auto z-0"
        />
      ) : null}

      {/* Minimal Top Bar */}
      <header className="relative z-10 flex items-center justify-between min-h-[36px]">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-surface/75 px-3 py-1">
          <span className="w-2 h-2 rounded-full bg-mint-meadow animate-calm-dot" aria-hidden="true" />
          <span className="font-body text-label-sm text-on-mint-meadow-tint tabular-nums">
            Terhubung • #{roomCode}
          </span>
        </div>

        {isStandby ? (
          <button
            type="button"
            onClick={onEnablePush}
            className="rounded-full bg-surface/75 px-3 py-1 font-body text-label-sm text-on-mint-meadow-tint hover:bg-surface transition-colors"
          >
            {pushStatus === 'enabled' ? 'Nada Aktif' : 'Aktifkan Nada'}
          </button>
        ) : null}
      </header>

      {/* Center Calm Sloth + Timer Pill */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center text-center gap-gutter-lg py-gutter-sm pointer-events-none">
        <div className="flex flex-col items-center gap-gutter-xs">
          <span className="font-body text-label-sm text-on-mint-meadow-tint">
            {isStandby
              ? 'Layar Anak Siap'
              : isNego
                ? 'Tambahan 2 Menit Aktif'
                : 'Fase Ketuk & Reda'}
          </span>
          <h1 className="font-headline text-headline-lg-mobile text-on-surface">
            {isStandby
              ? 'Layar menemanimu pelan'
              : isNego
                ? 'Oke, tuntaskan sebentar ya.'
                : 'Tarik napas pelan, ya.'}
          </h1>
          <p className="font-body text-body-md text-on-mint-meadow-tint max-w-xs">
            {isStandby
              ? pushNote || 'Saat Ibu mengirim ketukan lembut, layar ini akan mengajakmu beristirahat.'
              : parentNote || 'Ibu mengajak istirahat sebentar. Tuntaskan satu tontonan dengan tenang.'}
          </p>
        </div>

        <div className="flex flex-col items-center gap-gutter-md">
          <img
            src="/images/transisi_sloth_leaf.png"
            alt="Kungkang Slonest beristirahat tenang di atas daun"
            className="animate-calm-breathe w-40 h-auto object-contain"
          />

          {!isStandby ? (
            <div className="rounded-full bg-surface px-8 py-2.5 shadow-sm">
              <span className="font-headline text-display-lg-mobile text-on-surface tabular-nums">
                {formatCountdown(displaySec)}
              </span>
            </div>
          ) : null}
        </div>
      </main>

      {/* Bottom Thumb-Friendly Actions */}
      <footer className="relative z-10 w-full flex flex-col gap-gutter-sm pt-gutter-xs">
        {isStandby ? (
          pushStatus !== 'enabled' ? (
            <button
              type="button"
              onClick={onEnablePush}
              className="w-full rounded-full bg-mint-meadow text-white py-3.5 px-6 font-headline text-label-lg transition-transform duration-state-change active:scale-[0.98]"
            >
              Aktifkan Sinyal Lembut Ibu
            </button>
          ) : (
            <div className="w-full rounded-full bg-surface/80 text-on-mint-meadow-tint py-3.5 px-6 font-body text-label-lg text-center">
              Menunggu ketukan lembut dari Ibu...
            </div>
          )
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                triggerSoftHaptic(14);
                onAdvanceToBeralih();
              }}
              className="w-full rounded-full bg-mint-meadow text-white py-3.5 px-6 font-headline text-label-lg transition-transform duration-state-change active:scale-[0.98]"
            >
              Yuk, Reda &amp; Foto Benda
            </button>

            {negoAllowed ? (
              <button
                type="button"
                disabled={negoUsed || isNego}
                onClick={() => {
                  triggerSoftHaptic(14);
                  onRequestNego();
                }}
                className={`w-full rounded-full py-3 px-6 font-headline text-label-lg transition-transform duration-state-change ${
                  negoUsed || isNego
                    ? 'bg-surface text-on-surface-muted'
                    : 'bg-butter-yellow text-white active:scale-[0.98]'
                }`}
              >
                {negoUsed || isNego
                  ? 'Tambahan 2 Menit Aktif'
                  : 'Bentar Bu, 2 Menit Lagi (1x)'}
              </button>
            ) : null}
          </>
        )}
      </footer>
    </div>
  );
}
