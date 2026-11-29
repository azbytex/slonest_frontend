'use client';
import { useCallback, useState } from 'react';
import Link from 'next/link';
import { MobileAppShell } from '@/components/MobileAppShell';
import { SplashScreen } from '@/components/SplashScreen';
import { triggerSoftHaptic } from '@/lib/haptics';

export function RolePickerClient() {
    const [showSplash, setShowSplash] = useState(true);
    const handleSplashDone = useCallback(() => {
        setShowSplash(false);
    }, []);

    if (showSplash) {
        return (<MobileAppShell surfaceClassName="bg-mint-meadow-tint">
        <SplashScreen onComplete={handleSplashDone}/>
      </MobileAppShell>);
    }

    return (<MobileAppShell surfaceClassName="bg-surface">
      <div className="flex-1 bg-surface flex flex-col justify-between px-gutter-lg py-10 gap-gutter-lg overflow-hidden animate-screen-enter">
        <div className="min-h-[12px]" aria-hidden="true"/>

        {/* Centered Sloth Mascot & Title */}
        <main className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-md py-gutter-md">
          <div className="w-48 h-48 rounded-full bg-surface overflow-hidden flex items-center justify-center p-2">
            <img src="/images/sloth_nest_avatar.png" alt="Maskot Kungkang Slonest" className="w-full h-full object-cover scale-[1.05] mix-blend-multiply"/>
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
          <Link href="/ibu" onClick={() => triggerSoftHaptic(14)} className="w-full block rounded-full bg-sage-green text-white py-4 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:scale-[1.01] active:scale-[0.98]">
            Mulai sebagai Ibu
          </Link>
          <Link href="/anak" onClick={() => triggerSoftHaptic(14)} className="w-full block rounded-full bg-surface text-on-surface border border-on-surface/20 py-4 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:bg-surface-soft active:scale-[0.98]">
            Masuk Layar Anak
          </Link>
        </footer>
      </div>
    </MobileAppShell>);
}
