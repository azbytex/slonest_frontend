'use client';

import Link from 'next/link';
import { MobileAppShell } from '@/components/MobileAppShell';
import { InstallPwaButton } from '@/components/PwaPushRegistrar';
import { triggerSoftHaptic } from '@/lib/haptics';

export function RolePickerClient() {
  return (
    <MobileAppShell>
      <div className="flex-1 flex flex-col justify-between p-6 overflow-hidden animate-screen-enter">
        {/* Top Bar: Brand & Simulasi Shortcut */}
        <div className="flex items-center justify-between min-h-[36px]">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-full overflow-hidden bg-surface-card border border-border-soft flex items-center justify-center shrink-0">
              <img
                src="/images/logo-slonest.jpg"
                alt="Logo Slonest"
                className="w-full h-full object-cover scale-[2.15] translate-y-1 mix-blend-multiply"
              />
            </div>
            <span className="font-display text-lg font-extrabold text-text-primary">Slonest</span>
          </div>

          <Link
            href="/simulasi"
            onClick={() => triggerSoftHaptic()}
            className="inline-flex items-center gap-1 rounded-full bg-surface-card border border-border-soft px-3 py-1.5 font-sans text-xs font-semibold text-text-secondary hover:text-text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              devices
            </span>
            <span>Simulasi 2 Layar</span>
          </Link>
        </div>

        {/* Upper-Middle: Mascot & Identity */}
        <div className="flex flex-col items-center text-center gap-3 my-auto">
          <div className="w-40 h-40 rounded-3xl bg-surface-sky flex items-center justify-center p-3">
            <img
              src="/images/sloth_waving_hero.webp"
              alt="Kungkang Slonest menyapa"
              className="w-32 h-auto object-contain"
            />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-2xl font-extrabold text-text-primary">
              Pilih Peran di HP Ini
            </h1>
            <p className="font-sans text-xs font-medium text-text-secondary">
              Slow the scroll, bring out their best.
            </p>
          </div>
        </div>

        {/* Bottom Half (Thumb-Zone): Mode Ibu, Mode Anak & Install */}
        <div className="flex flex-col gap-3 pb-1">
          <Link
            href="/ibu"
            onClick={() => triggerSoftHaptic(14)}
            className="w-full h-16 rounded-2xl bg-accent-ketuk hover:bg-accent-ketuk-hover active:scale-[0.98] text-white px-5 flex items-center justify-between transition-all duration-500 ease-out"
          >
            <div className="flex flex-col text-left">
              <span className="font-display text-lg font-bold leading-tight">Mode Ibu</span>
              <span className="font-sans text-xs text-white/85">Buat kode 4 digit &amp; kirim sinyal jeda</span>
            </div>
            <span className="material-symbols-outlined text-2xl" aria-hidden="true">
              arrow_forward
            </span>
          </Link>

          <Link
            href="/anak"
            onClick={() => triggerSoftHaptic(14)}
            className="w-full h-16 rounded-2xl bg-accent-tenang hover:opacity-95 active:scale-[0.98] text-white px-5 flex items-center justify-between transition-all duration-500 ease-out"
          >
            <div className="flex flex-col text-left">
              <span className="font-display text-lg font-bold leading-tight">Mode Anak</span>
              <span className="font-sans text-xs text-white/85">Masukkan PIN 4 angka dari HP Ibu</span>
            </div>
            <span className="material-symbols-outlined text-2xl" aria-hidden="true">
              arrow_forward
            </span>
          </Link>

          <div className="pt-1">
            <InstallPwaButton />
          </div>
        </div>
      </div>
    </MobileAppShell>
  );
}
