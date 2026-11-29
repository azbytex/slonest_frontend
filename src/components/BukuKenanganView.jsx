'use client';

import { useState } from 'react';
import { triggerSoftHaptic } from '@/lib/haptics';

const STARTER_MEMORIES = [
  {
    id: 'starter-1',
    objectName: 'Daun Mangga Teras',
    photoDataUrl: '/images/step_02_reda.png',
    storyText:
      'Si kungkang menemukan daun hijau segar di dekat pintu teras. Setelah mengamati garis daunnya yang tenang, mata terasa jauh lebih sejuk daripada melihat layar.',
    chatQuestion: 'Daun apa di halaman rumah yang bentuknya paling unik menurutmu?',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'starter-2',
    objectName: 'Cangkir Hangat',
    photoDataUrl: '/images/step_04_simpan.png',
    storyText:
      'Di meja keluarga ada cangkir hangat yang menemani waktu jeda sore. Ibu dan si kecil duduk berdampingan sambil bertukar cerita ringan sebelum makan malam.',
    chatQuestion: 'Minuman apa yang paling enak diminum sambil ngobrol sore ini?',
    createdAt: new Date(Date.now() - 172800000).toISOString(),
  },
];

function formatShortDate(iso) {
  try {
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(
      new Date(iso)
    );
  } catch {
    return '';
  }
}

export function BukuKenanganView({ memories, onBack, onRefresh, onDeleteMemory }) {
  const [selected, setSelected] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const items = memories.length > 0 ? memories : STARTER_MEMORIES;
  const isStarterOnly = memories.length === 0;

  const handleDelete = async (id) => {
    if (isStarterOnly || id.startsWith('starter-')) return;
    triggerSoftHaptic(14);
    setDeleting(true);
    try {
      await fetch(`/api/memories?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      onDeleteMemory?.(id);
      setSelected(null);
      await onRefresh?.();
    } catch {
      // ignore offline error
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="relative flex-1 flex flex-col overflow-hidden bg-surface text-on-surface animate-screen-enter">
      {/* Top Bar: Back chevron '<' on left + Buku Kenangan title */}
      <header className="px-gutter-lg pt-7 pb-3 flex items-center gap-2.5 shrink-0">
        {onBack ? (
          <button
            type="button"
            onClick={() => {
              triggerSoftHaptic();
              onBack();
            }}
            aria-label="Kembali ke Mode Ibu"
            className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-on-surface hover:bg-surface-soft transition-colors duration-state-change shrink-0"
          >
            <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
              chevron_left
            </span>
          </button>
        ) : null}

        <div className="min-w-0">
          <h1 className="font-headline text-headline-sm text-on-surface leading-tight truncate">
            Buku Kenangan
          </h1>
          <p className="font-body text-label-sm text-on-surface-muted tabular-nums truncate">
            Tersimpan lokal untuk Ibu &amp; Anak ({items.length} cerita)
          </p>
        </div>
      </header>

      {/* 2-Column Polaroid Scrapbook Grid */}
      <main className="flex-1 overflow-y-auto px-gutter-lg pb-6">
        <div className="grid grid-cols-2 gap-3.5 pt-1">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                triggerSoftHaptic();
                setSelected(item);
              }}
              className="text-left rounded-2xl bg-surface p-2.5 border border-on-surface/10 shadow-sm flex flex-col gap-2 hover:bg-surface-soft/40 active:scale-[0.98] transition-all"
            >
              <div className="w-full aspect-square rounded-xl overflow-hidden bg-sky-blue-tint/50 flex items-center justify-center">
                <img
                  src={item.photoDataUrl || '/images/step_04_simpan.png'}
                  alt={item.objectName}
                  className={
                    item.photoDataUrl?.startsWith('data:')
                      ? 'w-full h-full object-cover'
                      : 'w-full h-full object-contain p-2'
                  }
                />
              </div>
              <div className="px-0.5 pb-1 flex flex-col gap-0.5">
                <span className="font-headline text-[17px] font-bold text-on-surface truncate">
                  {item.objectName}
                </span>
                <span className="font-body text-[11px] font-semibold text-sky-blue tabular-nums">
                  {formatShortDate(item.createdAt)}
                </span>
                <p className="font-body text-[12px] text-on-surface-muted line-clamp-2 leading-snug pt-0.5">
                  {item.storyText}
                </p>
              </div>
            </button>
          ))}
        </div>
      </main>

      {/* Story Detail Bottom Sheet */}
      {selected ? (
        <div
          className="absolute inset-0 z-40 flex flex-col justify-end bg-on-surface/35"
          onClick={() => setSelected(null)}
        >
          <div
            className="animate-bottom-sheet rounded-t-xl bg-surface p-gutter-lg flex flex-col gap-gutter-md max-h-[82%] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-on-surface/15 mx-auto shrink-0" aria-hidden="true" />
            <div className="w-full h-48 rounded-lg overflow-hidden bg-surface-soft border border-on-surface/10 flex items-center justify-center shrink-0">
              <img
                src={selected.photoDataUrl || '/images/step_04_simpan.png'}
                alt={selected.objectName}
                className={
                  selected.photoDataUrl?.startsWith('data:')
                    ? 'w-full h-full object-cover'
                    : 'w-36 h-auto object-contain'
                }
              />
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-headline text-headline-sm font-bold text-on-surface leading-snug">
                  {selected.objectName}
                </h2>
                <p className="font-body text-label-sm text-on-surface-muted mt-0.5">
                  {formatShortDate(selected.createdAt)}
                </p>
              </div>

              {!isStarterOnly && !selected.id.startsWith('starter-') ? (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => handleDelete(selected.id)}
                  aria-label="Hapus kenangan"
                  className="w-9 h-9 rounded-full inline-flex items-center justify-center text-warm-coral hover:bg-warm-coral-tint transition-colors shrink-0"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    delete
                  </span>
                </button>
              ) : null}
            </div>

            <p className="font-body text-body-md text-on-surface">{selected.storyText}</p>
            <div className="rounded-md bg-butter-yellow-tint text-on-butter-yellow-tint p-gutter-md flex flex-col gap-gutter-xs">
              <p className="font-headline text-label-lg text-on-surface">Pertanyaan Obrolan Seru:</p>
              <p className="font-body text-label-sm text-on-butter-yellow-tint">
                {selected.chatQuestion}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="w-full rounded-full bg-sage-green text-white py-3.5 font-headline text-label-lg"
            >
              Tutup Cerita
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

