'use client';

import { useEffect } from 'react';
import { triggerSoftHaptic } from '@/lib/haptics';

interface SplashScreenProps {
  onComplete: () => void;
  durationMs?: number;
}

export function SplashScreen({ onComplete, durationMs = 2600 }: SplashScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [durationMs, onComplete]);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Layar pembuka Slonest, ketuk untuk melanjutkan"
      onClick={() => {
        triggerSoftHaptic();
        onComplete();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onComplete();
        }
      }}
      className="flex-1 bg-mint-meadow-tint flex flex-col items-center justify-center p-gutter-lg overflow-hidden cursor-pointer select-none"
    >
      <main className="flex flex-col items-center justify-center text-center gap-gutter-md">
        <div className="relative w-52 h-52 flex items-center justify-center">
          <div
            className="mg-orbit absolute inset-0 rounded-full border-2 border-dashed border-mint-meadow/50"
            aria-hidden="true"
          />
          <div
            className="mg-ripple absolute w-44 h-44 rounded-full bg-sky-blue-tint"
            aria-hidden="true"
          />

          <span
            className="mg-dot-1 absolute w-3 h-3 rounded-full bg-butter-yellow"
            aria-hidden="true"
          />
          <span
            className="mg-dot-2 absolute w-3.5 h-3.5 rounded-full bg-warm-coral"
            aria-hidden="true"
          />
          <span
            className="mg-dot-3 absolute w-2.5 h-2.5 rounded-full bg-sky-blue"
            aria-hidden="true"
          />
          <span
            className="mg-dot-4 absolute w-3 h-3 rounded-full bg-mint-meadow"
            aria-hidden="true"
          />

          <div className="mg-logo relative w-40 h-40 rounded-full bg-surface overflow-hidden flex items-center justify-center p-2 shadow-sm">
            <img
              src="/images/logo-slonest.jpg"
              alt="Maskot Kungkang Slonest"
              className="w-full h-full object-cover scale-[1.7] translate-y-2 mix-blend-multiply"
            />
          </div>
        </div>

        <h1 className="mg-text font-display text-display-lg text-on-surface tracking-tight">
          Slonest
        </h1>

        <div className="mg-bar w-16 h-1.5 rounded-full bg-mint-meadow origin-center" aria-hidden="true" />
      </main>
    </div>
  );
}
