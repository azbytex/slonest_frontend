'use client';

import { useEffect } from 'react';

/** Ditampilkan saat satu halaman error di HP, alih-alih layar putih "Application error". */
export default function ErrorPage({ error, reset }) {
  useEffect(() => {
    console.error('[Slonest] Halaman error:', error);
  }, [error]);

  return (
    <main className="min-h-screen bg-surface flex flex-col items-center justify-center gap-5 px-8 text-center">
      <img
        src="/images/sloth_nest_avatar.png"
        alt="Maskot Kungkang Slonest"
        className="w-28 h-28 rounded-full object-cover mix-blend-multiply"
      />
      <div className="flex flex-col gap-2">
        <h1 className="font-headline text-headline-sm text-on-surface">Ups, ada yang tersandung</h1>
        <p className="font-body text-body-md text-on-surface-muted">
          Tenang, kenangan yang sudah tersimpan tetap aman. Coba muat ulang ya.
        </p>
      </div>
      <div className="w-full max-w-xs flex flex-col gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="w-full rounded-full bg-sage-green text-white py-3.5 font-headline text-label-lg"
        >
          Coba Lagi
        </button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="w-full rounded-full border border-on-surface/15 bg-surface text-on-surface py-3 font-body text-label-lg"
        >
          Muat Ulang Halaman
        </button>
      </div>
    </main>
  );
}
