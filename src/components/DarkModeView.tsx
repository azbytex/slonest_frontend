'use client';

import { triggerSoftHaptic } from '@/lib/haptics';

interface DarkModeViewProps {
  acked: boolean;
  isParentView?: boolean;
  onAcknowledge?: () => void;
  onRestoreLight?: () => void;
}

export function DarkModeView({
  acked,
  isParentView = false,
  onAcknowledge,
  onRestoreLight,
}: DarkModeViewProps) {
  return (
    <div className="flex-1 bg-on-surface text-surface flex flex-col justify-between px-gutter-lg py-8 gap-gutter-lg overflow-hidden animate-screen-enter">
      {/* Minimal Top Bar (parent can step back cleanly; child view remains distraction-free) */}
      <header className="flex items-center justify-between min-h-[40px]">
        {isParentView && onRestoreLight ? (
          <button
            type="button"
            onClick={() => {
              triggerSoftHaptic();
              onRestoreLight();
            }}
            aria-label="Kembalikan Layar Anak"
            className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-surface/80 hover:bg-surface/10 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
              chevron_left
            </span>
          </button>
        ) : (
          <span />
        )}
      </header>

      {/* Calm Sleepy Center */}
      <main className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-lg py-gutter-md">
        <div className="w-40 h-40 rounded-full bg-surface/10 flex items-center justify-center p-4 animate-gentle-float">
          <img
            src="/images/bento_sloth_sleeping.png"
            alt="Kungkang Slonest tertidur tenang"
            className="w-full h-full object-contain"
          />
        </div>

        <div className="flex flex-col items-center gap-gutter-xs">
          <h1 className="font-headline text-display-lg-mobile text-surface">
            {acked ? 'Selamat tidur nyenyak' : 'Waktunya istirahat pelan'}
          </h1>
          <p className="font-body text-body-md text-surface/75 max-w-xs">
            {acked
              ? 'Kungkang ikut tidur menemani mimpimu malam ini.'
              : 'Layar diredupkan oleh Ibu. Mari simpan HP dan mulai bersiap tidur dengan tenang.'}
          </p>
        </div>
      </main>

      {/* Gentle Bottom Action */}
      <footer className="w-full pb-2">
        {isParentView && onRestoreLight ? (
          <button
            type="button"
            onClick={() => {
              triggerSoftHaptic(16);
              onRestoreLight();
            }}
            className="w-full rounded-full bg-sage-green text-white py-4 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:scale-[1.01] active:scale-[0.98]"
          >
            Kembalikan Layar Anak
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              triggerSoftHaptic(14);
              onAcknowledge?.();
            }}
            className="w-full rounded-full bg-surface/15 text-surface py-4 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:scale-[1.01] active:scale-[0.98]"
          >
            {acked ? 'Layar Siap Ditutup' : 'Mengerti, Selamat Malam'}
          </button>
        )}
      </footer>
    </div>
  );
}
