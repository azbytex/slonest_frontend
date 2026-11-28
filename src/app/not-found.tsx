import Link from 'next/link';
import { MobileAppShell } from '@/components/MobileAppShell';

export default function NotFound() {
  return (
    <MobileAppShell>
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-4">
        <img
          src="/images/sloth_waving_hero.webp"
          alt="Slonest"
          className="w-32 h-auto object-contain"
        />
        <h1 className="font-display text-2xl font-bold text-text-primary">
          Halaman belum tersedia
        </h1>
        <p className="font-sans text-sm text-text-secondary max-w-xs">
          Yuk kembali ke layar utama aplikasi Slonest.
        </p>
        <Link
          href="/app"
          className="rounded-2xl bg-accent-tenang text-white px-6 py-3 font-sans text-sm font-bold"
        >
          Kembali ke Slonest
        </Link>
      </div>
    </MobileAppShell>
  );
}

