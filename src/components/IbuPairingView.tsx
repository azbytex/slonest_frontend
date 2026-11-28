'use client';

import Link from 'next/link';
import { triggerSoftHaptic } from '@/lib/haptics';

interface IbuPairingViewProps {
  code: string;
  anakConnected: boolean;
  copied: boolean;
  embedded?: boolean;
  onCopyCode: () => void;
  onRegenerateCode: () => void;
  onEnterControl: () => void;
}

export function IbuPairingView({
  code,
  anakConnected,
  copied,
  embedded = false,
  onCopyCode,
  onRegenerateCode,
  onEnterControl,
}: IbuPairingViewProps) {
  const digits = code && /^\d{4}$/.test(code) ? code.split('') : ['•', '•', '•', '•'];

  return (
    <div className="flex-1 bg-surface flex flex-col justify-between px-gutter-lg py-8 gap-gutter-md overflow-hidden animate-screen-enter">
      {/* Minimal Top Bar */}
      <header className="flex items-center justify-between min-h-[40px]">
        {!embedded ? (
          <Link
            href="/app?skipSplash=1"
            aria-label="Kembali ke pilih peran"
            className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-on-surface hover:bg-surface-soft transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
              chevron_left
            </span>
          </Link>
        ) : (
          <span />
        )}

        <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-soft border border-on-surface/10 px-3 py-1">
          <span
            className={`w-2 h-2 rounded-full ${
              anakConnected ? 'bg-mint-meadow animate-calm-dot' : 'bg-on-surface-muted/50'
            }`}
            aria-hidden="true"
          />
          <span className="font-body text-label-sm text-on-surface-muted">
            {anakConnected ? 'HP Anak Terhubung' : 'Menunggu HP Anak'}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-xl py-gutter-sm">
        <div className="flex flex-col items-center gap-gutter-xs">
          <div className="w-24 h-24 rounded-full bg-surface overflow-hidden flex items-center justify-center p-1 mb-1">
            <img
              src="/images/logo-slonest.jpg"
              alt="Maskot Kungkang Slonest"
              className="w-full h-full object-cover scale-[1.7] translate-y-1 mix-blend-multiply"
            />
          </div>
          <h1 className="font-headline text-headline-lg-mobile text-on-surface">
            Kode Sambung
          </h1>
          <p className="font-body text-body-md text-on-surface-muted max-w-xs">
            Masukkan kode ini di layar anak
          </p>
        </div>

        {/* 4 Underline Digit Slots + Tap-to-Copy */}
        <div className="flex flex-col items-center gap-gutter-md">
          <button
            type="button"
            onClick={onCopyCode}
            aria-label={`Salin kode sambung ${code}`}
            className="flex items-center justify-center gap-gutter-md px-3 py-1 rounded-md hover:bg-surface-soft/70 active:scale-[0.98] transition-all"
          >
            {digits.map((digit, idx) => (
              <span
                key={idx}
                className="w-14 border-b-2 border-on-surface/25 pb-2 font-headline text-display-lg text-on-surface tabular-nums"
              >
                {digit}
              </span>
            ))}
          </button>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onCopyCode}
              className="inline-flex items-center gap-1 font-body text-label-sm text-sage-green hover:underline"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {copied ? 'check' : 'content_copy'}
              </span>
              <span>{copied ? 'Kode tersalin!' : 'Salin kode'}</span>
            </button>

            <span className="text-on-surface/20" aria-hidden="true">
              •
            </span>

            <button
              type="button"
              onClick={() => {
                triggerSoftHaptic();
                onRegenerateCode();
              }}
              className="font-body text-label-sm text-on-surface-muted hover:text-on-surface transition-colors duration-state-change"
            >
              Acak ulang kode
            </button>
          </div>
        </div>
      </main>

      {/* Bottom Open Ibu Screen CTA */}
      <footer className="w-full pb-2">
        <button
          type="button"
          onClick={() => {
            triggerSoftHaptic(14);
            onEnterControl();
          }}
          className="w-full block rounded-full bg-sage-green text-white py-4 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:scale-[1.01] active:scale-[0.98]"
        >
          Buka Layar Ibu
        </button>
      </footer>
    </div>
  );
}
