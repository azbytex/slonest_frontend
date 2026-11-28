'use client';

import type { RefObject } from 'react';
import { triggerSoftHaptic } from '@/lib/haptics';

interface AnakBeralihViewProps {
  cameraReady: boolean;
  cameraUnavailable: boolean;
  localDetectionEnabled: boolean;
  capturedPhoto: string | null;
  activeObjectName: string | null;
  streamStoryText: string;
  streamQuestion: string;
  isStreaming: boolean;
  savingMemory: boolean;
  fallbackSheetOpen: boolean;
  customObjectName: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onShutterClick: () => void;
  onUploadPhoto: (file?: File) => void;
  onOpenFallback: () => void;
  onCloseFallback: () => void;
  onCustomObjectNameChange: (val: string) => void;
  onSelectCategory: (category: string) => void;
  onSaveMemory: () => void;
}

const FALLBACK_CHIPS = ['Boneka', 'Buku', 'Tanaman', 'Benda Lucu'];

export function AnakBeralihView({
  cameraReady,
  cameraUnavailable,
  localDetectionEnabled,
  capturedPhoto,
  activeObjectName,
  streamStoryText,
  streamQuestion,
  isStreaming,
  savingMemory,
  fallbackSheetOpen,
  customObjectName,
  videoRef,
  fileInputRef,
  onShutterClick,
  onUploadPhoto,
  onOpenFallback,
  onCloseFallback,
  onCustomObjectNameChange,
  onSelectCategory,
  onSaveMemory,
}: AnakBeralihViewProps) {
  // Cerita Mini Screen (Stitch 13)
  if (activeObjectName) {
    return (
      <div className="relative flex-1 bg-sky-blue-tint text-on-sky-blue-tint flex flex-col justify-between px-gutter-lg py-8 gap-gutter-md overflow-hidden animate-screen-enter">
        <header className="flex items-center justify-between min-h-[36px] shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerSoftHaptic();
              onOpenFallback();
            }}
            aria-label="Ganti nama benda"
            className="rounded-full bg-surface/75 px-3 py-1 font-body text-label-sm text-on-sky-blue-tint hover:bg-surface transition-colors"
          >
            Ganti Benda
          </button>
          <span className="font-body text-label-sm text-on-sky-blue-tint">Tersinkron ke Ibu</span>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center gap-gutter-md py-1 overflow-y-auto">
          <div className="flex flex-col items-center text-center gap-gutter-xs shrink-0">
            <span className="font-body text-label-sm text-on-sky-blue-tint">Cerita Tersinkron</span>
            <h1 className="font-headline text-headline-lg-mobile text-on-surface">
              {activeObjectName}
            </h1>
          </div>

          <div className="w-full rounded-xl bg-surface p-gutter-lg flex flex-col gap-gutter-md shadow-sm">
            <img
              src={capturedPhoto || '/images/transisi_sloth_leaf.png'}
              alt={`Foto ${activeObjectName}`}
              className={`mx-auto object-contain rounded-md ${
                capturedPhoto?.startsWith('data:') ? 'w-28 h-28 object-cover' : 'w-28 h-auto'
              }`}
            />

            <p className="font-body text-body-md text-on-surface text-center">
              {streamStoryText}
              {isStreaming ? (
                <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-sky-blue rounded-full animate-pulse" />
              ) : null}
            </p>

            {streamQuestion ? (
              <div className="w-full rounded-md bg-butter-yellow-tint text-on-butter-yellow-tint p-gutter-md flex flex-col gap-gutter-xs text-left">
                <span className="font-headline text-label-lg text-on-surface">
                  Pertanyaan Obrolan Seru:
                </span>
                <span className="font-body text-label-sm text-on-butter-yellow-tint">
                  {streamQuestion}
                </span>
              </div>
            ) : null}
          </div>
        </main>

        <footer className="w-full pb-1 shrink-0">
          <button
            type="button"
            disabled={isStreaming || savingMemory || !streamStoryText}
            onClick={onSaveMemory}
            className="w-full block rounded-full bg-sage-green text-white py-4 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:scale-[1.01] active:scale-[0.98] disabled:opacity-55"
          >
            {savingMemory ? 'Menyimpan Kenangan...' : 'Simpan ke Buku Kenangan'}
          </button>
        </footer>

        {fallbackSheetOpen ? (
          <FallbackObjectSheet
            customObjectName={customObjectName}
            onCustomObjectNameChange={onCustomObjectNameChange}
            onClose={onCloseFallback}
            onSelectCategory={onSelectCategory}
          />
        ) : null}
      </div>
    );
  }

  // Foto Benda Camera Viewfinder (Stitch 11)
  return (
    <div className="relative flex-1 bg-sky-blue-tint text-on-sky-blue-tint flex flex-col justify-between px-gutter-lg py-8 gap-gutter-md overflow-hidden animate-screen-enter">
      <header className="flex items-center justify-between min-h-[36px]">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/75 px-3 py-1 font-body text-label-sm text-on-sky-blue-tint">
          <span className="w-2 h-2 rounded-full bg-mint-meadow" aria-hidden="true" />
          <span>{localDetectionEnabled ? 'Deteksi Lokal Siap' : 'Pilih Benda Nyata'}</span>
        </span>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-md py-gutter-xs">
        <div className="flex flex-col items-center gap-gutter-xs">
          <span className="font-body text-label-sm text-on-sky-blue-tint">Fase Beralih</span>
          <h1 className="font-headline text-headline-lg-mobile text-on-surface">
            Potret 1 benda di dekatmu!
          </h1>
          <p className="font-body text-body-md text-on-sky-blue-tint max-w-xs">
            Arahkan kamera ke benda nyata untuk membuat cerita mini bersama Ibu.
          </p>
        </div>

        <div className="w-full rounded-xl bg-on-surface text-surface p-gutter-lg flex flex-col items-center gap-gutter-md">
          {cameraReady ? (
            <div className="w-full h-44 rounded-md overflow-hidden bg-black/40">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <img
                src="/images/step_03_beralih.png"
                alt="Pratinjau kamera lokal untuk memotret benda nyata"
                className="w-36 h-auto object-contain rounded-md bg-surface p-2"
              />
              {cameraUnavailable ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-full bg-surface/15 text-surface px-3 py-1 font-body text-label-sm"
                >
                  Pilih Foto dari Perangkat
                </button>
              ) : null}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => onUploadPhoto(e.target.files?.[0])}
              />
            </div>
          )}

          {/* Quick Fallback Chips */}
          <div className="flex flex-wrap items-center justify-center gap-gutter-xs">
            {FALLBACK_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  triggerSoftHaptic();
                  onSelectCategory(chip);
                }}
                className="rounded-full bg-surface/15 hover:bg-surface/25 text-surface px-3 py-1 font-body text-label-sm transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onShutterClick}
            className="w-full rounded-full bg-sky-blue text-white py-3.5 px-6 font-headline text-label-lg inline-flex items-center justify-center gap-gutter-sm transition-transform duration-state-change active:scale-[0.98]"
          >
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              photo_camera
            </span>
            <span>Potret Benda</span>
          </button>
        </div>
      </main>

      <footer className="min-h-[8px]" />

      {fallbackSheetOpen ? (
        <FallbackObjectSheet
          customObjectName={customObjectName}
          onCustomObjectNameChange={onCustomObjectNameChange}
          onClose={onCloseFallback}
          onSelectCategory={onSelectCategory}
        />
      ) : null}
    </div>
  );
}

function FallbackObjectSheet({
  customObjectName,
  onCustomObjectNameChange,
  onClose,
  onSelectCategory,
}: {
  customObjectName: string;
  onCustomObjectNameChange: (val: string) => void;
  onClose: () => void;
  onSelectCategory: (cat: string) => void;
}) {
  return (
    <div
      className="absolute inset-0 z-40 flex flex-col justify-end bg-on-surface/35"
      onClick={onClose}
    >
      <div
        className="animate-bottom-sheet rounded-t-xl bg-surface p-gutter-lg flex flex-col gap-gutter-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-on-surface/15 mx-auto" aria-hidden="true" />
        <h2 className="font-headline text-headline-sm text-on-surface text-center">
          Benda apa yang kamu lihat di dekatmu?
        </h2>
        <input
          type="text"
          value={customObjectName}
          onChange={(e) => onCustomObjectNameChange(e.target.value)}
          placeholder="Tulis nama benda (mis. Bantal Kuning)..."
          className="w-full rounded-full bg-surface-soft border border-on-surface/15 px-4 py-3 font-body text-label-lg text-on-surface focus:outline-none focus:border-sage-green"
        />
        <div className="grid grid-cols-2 gap-gutter-sm">
          {FALLBACK_CHIPS.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              className="rounded-full bg-surface-soft border border-on-surface/10 py-3 px-4 font-headline text-label-lg text-on-surface active:scale-95 transition-transform"
            >
              {cat}
            </button>
          ))}
        </div>
        {customObjectName.trim() ? (
          <button
            type="button"
            onClick={() => onSelectCategory(customObjectName.trim())}
            className="w-full rounded-full bg-sage-green text-white py-3.5 font-headline text-label-lg"
          >
            Buat Cerita {customObjectName.trim()}
          </button>
        ) : null}
      </div>
    </div>
  );
}
