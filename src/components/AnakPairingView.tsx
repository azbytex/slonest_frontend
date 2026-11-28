'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { triggerSoftHaptic } from '@/lib/haptics';

interface AnakPairingViewProps {
  digits: string[];
  joining: boolean;
  error: string | null;
  embedded?: boolean;
  onDigitPress: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  onSubmit: () => void;
}

const KEYPAD_NUMS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function AnakPairingView({
  digits,
  joining,
  error,
  embedded = false,
  onDigitPress,
  onBackspace,
  onClear,
  onSubmit,
}: AnakPairingViewProps) {
  useEffect(() => {
    if (embedded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        onDigitPress(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        onBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [embedded, onBackspace, onDigitPress, onSubmit]);

  const filledCount = digits.filter((d) => d !== '').length;

  return (
    <div className="flex-1 bg-surface flex flex-col justify-between px-gutter-lg py-6 gap-gutter-md overflow-hidden animate-screen-enter">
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
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-between text-center gap-gutter-md py-gutter-xs">
        <div className="flex flex-col items-center gap-gutter-xs">
          <div className="w-20 h-20 rounded-full bg-surface overflow-hidden flex items-center justify-center p-1">
            <img
              src="/images/logo-slonest.jpg"
              alt="Maskot Kungkang Slonest"
              className="w-full h-full object-cover scale-[1.7] translate-y-1 mix-blend-multiply"
            />
          </div>
          <h1 className="font-headline text-headline-lg-mobile text-on-surface">
            Masuk Layar Anak
          </h1>
          <p className="font-body text-body-md text-on-surface-muted max-w-xs">
            Masukkan 4 digit kode dari layar Ibu
          </p>
        </div>

        {/* 4 Underline PIN Display */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center justify-center gap-gutter-md" aria-label="PIN 4 digit">
            {digits.map((d, idx) => (
              <span
                key={idx}
                className={`w-12 border-b-2 pb-1 font-headline text-display-lg-mobile tabular-nums min-h-[44px] flex items-center justify-center transition-colors ${
                  d
                    ? 'border-sage-green text-on-surface'
                    : idx === filledCount
                      ? 'border-on-surface/50 text-on-surface-muted/40'
                      : 'border-on-surface/25 text-on-surface-muted/40'
                }`}
              >
                {d || '•'}
              </span>
            ))}
          </div>
          {error ? (
            <p className="font-body text-label-sm text-warm-coral font-medium">{error}</p>
          ) : null}
        </div>

        {/* Tactile Numeric Keypad */}
        <div className="w-full max-w-[290px] grid grid-cols-3 gap-gutter-sm pt-gutter-xs">
          {KEYPAD_NUMS.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => {
                triggerSoftHaptic();
                onDigitPress(num);
              }}
              className="rounded-full bg-surface-soft py-3 font-headline text-headline-sm text-on-surface transition-transform duration-state-change active:scale-95 hover:bg-surface-soft/80"
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              triggerSoftHaptic();
              onClear();
            }}
            className="rounded-full bg-surface py-3 font-body text-label-sm text-on-surface-muted transition-transform duration-state-change active:scale-95"
          >
            Hapus
          </button>
          <button
            type="button"
            onClick={() => {
              triggerSoftHaptic();
              onDigitPress('0');
            }}
            className="rounded-full bg-surface-soft py-3 font-headline text-headline-sm text-on-surface transition-transform duration-state-change active:scale-95 hover:bg-surface-soft/80"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => {
              triggerSoftHaptic();
              onBackspace();
            }}
            aria-label="Hapus 1 angka"
            className="rounded-full bg-surface py-3 font-body text-on-surface-muted flex items-center justify-center transition-transform duration-state-change active:scale-95"
          >
            <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
              backspace
            </span>
          </button>
        </div>
      </main>

      {/* Bottom Connect Action */}
      <footer className="w-full pb-2">
        <button
          type="button"
          disabled={joining || filledCount < 4}
          onClick={() => {
            triggerSoftHaptic(14);
            onSubmit();
          }}
          className="w-full block rounded-full bg-sage-green text-white py-4 px-gutter-lg font-headline text-label-lg text-center transition-all duration-state-change hover:scale-[1.01] active:scale-[0.98] disabled:opacity-55 disabled:hover:scale-100"
        >
          {joining ? 'Menyambungkan...' : 'Hubungkan ke Ibu'}
        </button>
      </footer>
    </div>
  );
}
