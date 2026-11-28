'use client';

import { useState } from 'react';
import type { SyncedStoryPayload } from '@/lib/socket';

interface ScrapbookViewProps {
  memories: SyncedStoryPayload[];
  onClose?: () => void;
  title?: string;
  subtitle?: string;
}

const STARTER_MEMORIES: SyncedStoryPayload[] = [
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

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function ScrapbookGallery({
  memories,
  onClose,
  title = 'Buku Kenangan',
  subtitle = 'Koleksi cerita nyata bersama Ibu',
}: ScrapbookViewProps) {
  const [selected, setSelected] = useState<SyncedStoryPayload | null>(null);
  const items = memories.length > 0 ? memories : STARTER_MEMORIES;

  return (
    <div className="relative flex-1 flex flex-col overflow-hidden bg-surface-base animate-screen-enter">
      {/* Top Bar */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-3 shrink-0">
        <div>
          <h2 className="font-display text-xl font-bold text-text-primary">{title}</h2>
          <p className="font-sans text-xs text-text-muted">{subtitle}</p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-surface-card border border-border-soft px-4 py-2 font-sans text-xs font-semibold text-text-secondary active:scale-95 transition-transform"
          >
            Kembali
          </button>
        ) : null}
      </div>

      {/* Scrapbook 2-column Polaroid Grid */}
      <div className="flex-1 overflow-y-auto px-5 pb-6">
        <div className="grid grid-cols-2 gap-3.5 pt-1">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className={`text-left rounded-2xl bg-surface-card p-2 border border-border-soft shadow-calm flex flex-col gap-2 active:scale-[0.98] transition-transform ${
                idx % 2 === 0 ? '-rotate-1' : 'rotate-1'
              }`}
            >
              <div className="w-full aspect-square rounded-xl overflow-hidden bg-surface-sky/50">
                <img
                  src={item.photoDataUrl}
                  alt={item.objectName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="px-1 pb-1 flex flex-col gap-0.5">
                <span className="font-display text-sm font-bold text-text-primary truncate">
                  {item.objectName}
                </span>
                <span className="font-sans text-[11px] text-text-muted">
                  {formatShortDate(item.createdAt)}
                </span>
                <p className="font-story text-xs text-text-secondary line-clamp-2 leading-snug pt-0.5">
                  {item.storyText}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Story Detail Bottom Sheet */}
      {selected ? (
        <div
          className="absolute inset-0 z-40 flex flex-col justify-end bg-text-primary/25"
          onClick={() => setSelected(null)}
        >
          <div
            className="animate-bottom-sheet rounded-t-3xl bg-surface-card border-t border-border-soft p-5 flex flex-col gap-3.5 max-h-[82%] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-border-soft mx-auto shrink-0" aria-hidden="true" />
            <div className="flex items-center gap-3">
              <div className="w-20 h-20 rounded-2xl bg-surface-base p-1.5 border border-border-soft -rotate-2 shrink-0">
                <img
                  src={selected.photoDataUrl}
                  alt={selected.objectName}
                  className="w-full h-full rounded-xl object-cover"
                />
              </div>
              <div>
                <span className="inline-flex rounded-full bg-accent-tenang-soft px-3 py-0.5 font-sans text-xs font-bold text-text-primary">
                  {selected.objectName}
                </span>
                <p className="font-sans text-xs text-text-muted mt-1">
                  {formatShortDate(selected.createdAt)}
                </p>
              </div>
            </div>
            <p className="font-story text-[18px] font-semibold leading-[1.7] text-text-primary">
              {selected.storyText}
            </p>
            <div className="rounded-2xl bg-surface-sky p-4">
              <p className="font-sans text-xs font-bold text-text-primary mb-1">Pertanyaan Obrolan</p>
              <p className="font-sans text-sm text-text-primary">{selected.chatQuestion}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="w-full h-12 rounded-2xl bg-accent-tenang text-white font-sans text-sm font-bold"
            >
              Tutup Cerita
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

