'use client';

import { useState } from 'react';
import { triggerSoftHaptic } from '@/lib/haptics';
import type { SyncedStoryPayload } from '@/lib/socket';

interface ScrapbookViewProps {
  memories: SyncedStoryPayload[];
  redaDurationMin?: number;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  onClose?: () => void;
}

const STARTER_MEMORIES: SyncedStoryPayload[] = [
  {
    id: 'starter-bantal',
    objectName: 'Bantal Kuning',
    photoDataUrl: '/images/step_04_simpan.png',
    storyText:
      'Si kungkang menemukan Bantal Kuning empuk di kamar! Benda hangat ini selalu menjaga mimpi indah setelah layar beristirahat. Yuk letakkan HP dan ceritakan ke Ibu!',
    chatQuestion: '"Bu, waktu Ibu kecil dulu, benda favorit Ibu di kamar apa?"',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'starter-gelas',
    objectName: 'Gelas Biru',
    photoDataUrl: '/images/step_03_beralih.png',
    storyText:
      'Di meja makan ada Gelas Biru yang menemani waktu jeda sore. Setelah minum air putih bersama, mata terasa jauh lebih segar daripada terus menatap layar.',
    chatQuestion: 'Minuman apa yang paling seru diminum bareng Ibu sore ini?',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'starter-boneka',
    objectName: 'Boneka Beruang',
    photoDataUrl: '/images/step_02_reda.png',
    storyText:
      'Boneka Beruang lembut duduk menunggu di sudut sofa. Si kungkang mengajaknya bermain tebak suara hewan sambil beristirahat dari layar.',
    chatQuestion: 'Kalau boneka ini bisa bicara malam ini, cerita apa yang ingin ia dengar?',
    createdAt: new Date(Date.now() - 172800000).toISOString(),
  },
];

function formatRelativeDate(iso: string): string {
  try {
    const diffDays = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    if (diffDays <= 0) return 'Hari Ini';
    if (diffDays === 1) return 'Kemarin';
    if (diffDays <= 6) return `${diffDays} Hari Lalu`;
    return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(iso));
  } catch {
    return 'Baru saja';
  }
}

export function ScrapbookGallery({
  memories,
  redaDurationMin = 2,
  eyebrow = 'Fase Simpan',
  title = 'Hebat, layar selesai tenang!',
  subtitle = 'Kenangan hari ini tersimpan rapi di perangkat.',
  primaryActionLabel = 'Tutup Layar & Main Nyata',
  onPrimaryAction,
  onClose,
}: ScrapbookViewProps) {
  const [selected, setSelected] = useState<SyncedStoryPayload | null>(null);
  const items = memories.length > 0 ? memories : STARTER_MEMORIES;
  const featured = items[0];
  const recent = items.slice(1, 5);

  return (
    <div className="relative flex-1 bg-surface text-on-surface flex flex-col justify-between px-gutter-lg py-8 gap-gutter-md overflow-hidden animate-screen-enter">
      {/* Minimal Top Bar */}
      <header className="flex items-center justify-between min-h-[40px] shrink-0">
        {onClose ? (
          <button
            type="button"
            onClick={() => {
              triggerSoftHaptic();
              onClose();
            }}
            aria-label="Kembali"
            className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-on-surface hover:bg-surface-soft transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
              chevron_left
            </span>
          </button>
        ) : (
          <span />
        )}
        <span className="font-body text-label-sm text-on-surface-muted tabular-nums">
          {items.length} Kenangan
        </span>
      </header>

      {/* Main Memory Book Content */}
      <main className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-md overflow-y-auto py-1">
        <div className="flex flex-col items-center gap-gutter-xs shrink-0">
          <span className="font-body text-label-sm text-on-surface-muted">{eyebrow}</span>
          <h1 className="font-headline text-headline-lg-mobile text-on-surface">{title}</h1>
          <p className="font-body text-body-md text-on-surface-muted max-w-xs">{subtitle}</p>
        </div>

        {/* Featured Today's Memory Card */}
        {featured ? (
          <button
            type="button"
            onClick={() => {
              triggerSoftHaptic();
              setSelected(featured);
            }}
            className="w-full rounded-xl bg-surface-soft p-gutter-lg flex flex-col items-center gap-gutter-sm hover:bg-surface-soft/80 active:scale-[0.99] transition-all shrink-0"
          >
            <img
              src={featured.photoDataUrl || '/images/step_04_simpan.png'}
              alt={`Cerita ${featured.objectName}`}
              className={`object-contain rounded-md ${
                featured.photoDataUrl?.startsWith('data:') ? 'w-32 h-32 object-cover' : 'w-36 h-auto'
              }`}
            />
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-headline-sm text-on-surface">
                Cerita {featured.objectName}
              </span>
              <span className="font-body text-label-sm text-on-surface-muted tabular-nums">
                {formatRelativeDate(featured.createdAt)} • {redaDurationMin} Menit Tenang
              </span>
            </div>
          </button>
        ) : null}

        {/* Recent Saved Memories */}
        {recent.length > 0 ? (
          <section aria-label="Kenangan sebelumnya" className="w-full flex flex-col gap-gutter-sm">
            {recent.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  triggerSoftHaptic();
                  setSelected(item);
                }}
                className="w-full rounded-full bg-surface border border-on-surface/10 px-5 py-3 flex items-center justify-between hover:bg-surface-soft active:scale-[0.99] transition-all"
              >
                <span className="font-headline text-label-lg text-on-surface truncate pr-2">
                  Cerita {item.objectName}
                </span>
                <span className="font-body text-label-sm text-on-surface-muted tabular-nums shrink-0">
                  {formatRelativeDate(item.createdAt)}
                </span>
              </button>
            ))}
          </section>
        ) : null}
      </main>

      {/* Primary Finish Action */}
      <footer className="w-full pb-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            triggerSoftHaptic(14);
            if (onPrimaryAction) onPrimaryAction();
            else if (onClose) onClose();
          }}
          className="w-full block rounded-full bg-sage-green text-white py-4 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:scale-[1.01] active:scale-[0.98]"
        >
          {primaryActionLabel}
        </button>
      </footer>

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
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-md bg-surface-soft p-1.5 border border-on-surface/10 shrink-0 overflow-hidden flex items-center justify-center">
                <img
                  src={selected.photoDataUrl || '/images/step_04_simpan.png'}
                  alt={selected.objectName}
                  className="w-full h-full rounded-sm object-cover"
                />
              </div>
              <div>
                <span className="inline-flex rounded-full bg-mint-meadow-tint text-on-mint-meadow-tint px-3 py-0.5 font-body text-label-sm">
                  {selected.objectName}
                </span>
                <p className="font-body text-label-sm text-on-surface-muted mt-1">
                  {formatRelativeDate(selected.createdAt)}
                </p>
              </div>
            </div>
            <p className="font-body text-body-md text-on-surface">{selected.storyText}</p>
            <div className="rounded-md bg-butter-yellow-tint text-on-butter-yellow-tint p-gutter-md flex flex-col gap-gutter-xs">
              <p className="font-headline text-label-lg text-on-surface">Pertanyaan Obrolan Seru:</p>
              <p className="font-body text-label-sm text-on-butter-yellow-tint">{selected.chatQuestion}</p>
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
