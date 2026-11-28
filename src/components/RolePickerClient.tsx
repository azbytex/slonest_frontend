'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { MobileAppShell } from '@/components/MobileAppShell';
import { InstallPwaButton } from '@/components/PwaPushRegistrar';
import { SplashScreen } from '@/components/SplashScreen';
import { triggerSoftHaptic } from '@/lib/haptics';

export function RolePickerClient() {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('skipSplash') === '1') {
        setShowSplash(false);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
  }, []);

  if (showSplash) {
    return (
      <MobileAppShell surfaceClassName="bg-mint-meadow-tint">
        <SplashScreen onComplete={handleSplashDone} />
      </MobileAppShell>
    );
  }

  return (
    <MobileAppShell surfaceClassName="bg-surface">
      <div className="flex-1 bg-surface flex flex-col justify-between px-gutter-lg py-10 gap-gutter-lg overflow-hidden animate-screen-enter">
        {/* Minimal Top Corner Link for Desktop Simulator Preview */}
        <header className="flex items-center justify-between min-h-[36px]">
          <Link
            href="/"
            aria-label="Kembali ke beranda"
            className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-on-surface hover:bg-surface-soft transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
              chevron_left
            </span>
          </Link>

          <Link
            href="/simulasi"
            onClick={() => triggerSoftHaptic()}
            className="inline-flex items-center gap-1.5 rounded-full bg-surface-soft border border-on-surface/10 px-3 py-1.5 font-body text-label-sm text-on-surface-muted hover:text-on-surface transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              devices
            </span>
            <span>Simulasi 2 Layar</span>
          </Link>
        </header>

        {/* Centered Sloth Mascot & Title */}
        <main className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-md py-gutter-md">
          <div className="w-48 h-48 rounded-full bg-surface overflow-hidden flex items-center justify-center p-2">
            <img
              src="/images/logo-slonest.jpg"
              alt="Maskot Kungkang Slonest"
              className="w-full h-full object-cover scale-[1.7] translate-y-2 mix-blend-multiply"
            />
          </div>

          <div className="flex flex-col items-center gap-gutter-xs">
            <h1 className="font-headline text-display-lg text-on-surface tracking-tight">
              Slonest
            </h1>
            <p className="font-body text-body-md text-on-surface-muted text-pretty">
              Slow the scroll, bring out their best.
            </p>
          </div>
        </main>

        {/* Bottom Two Pill Buttons */}
        <footer className="w-full flex flex-col gap-gutter-sm pb-2">
          <Link
            href="/ibu"
            onClick={() => triggerSoftHaptic(14)}
            className="w-full block rounded-full bg-sage-green text-white py-4 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:scale-[1.01] active:scale-[0.98]"
          >
            Mulai sebagai Ibu
          </Link>
          <Link
            href="/anak"
            onClick={() => triggerSoftHaptic(14)}
            className="w-full block rounded-full bg-surface text-on-surface border border-on-surface/20 py-4 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:bg-surface-soft active:scale-[0.98]"
          >
            Masuk Layar Anak
          </Link>
          <div className="pt-1">
            <InstallPwaButton />
          </div>
        </footer>
      </div>
    </MobileAppShell>
  );
}
