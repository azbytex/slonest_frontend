'use client';
import { triggerSoftHaptic } from '@/lib/haptics';
const FALLBACK_CHIPS = ['Boneka', 'Buku', 'Tanaman', 'Benda Lucu'];
export function AnakBeralihView({ cameraReady, mirrorCamera, cameraUnavailable, localDetectionEnabled, capturedPhoto, activeObjectName, streamStoryText, streamQuestion, isStreaming, savingMemory, savedMemoryDone, fallbackSheetOpen, customObjectName, videoRef, fileInputRef, onBackToReda, onBackToCamera, onShutterClick, onUploadPhoto, onOpenFallback, onCloseFallback, onCustomObjectNameChange, onSelectCategory, onSaveMemory, }) {
    if (activeObjectName) {
        return (<div className="relative flex-1 bg-sky-blue-tint text-on-sky-blue-tint flex flex-col justify-between px-gutter-lg py-8 gap-gutter-md overflow-hidden animate-screen-enter">
        <header className="flex items-center justify-between min-h-[40px] shrink-0">
          <button type="button" onClick={() => { triggerSoftHaptic(); onBackToCamera?.(); }} aria-label="Kembali ke Foto Benda" className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-on-surface hover:bg-surface/60 transition-colors duration-state-change">
            <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">chevron_left</span>
          </button>
          <button type="button" onClick={() => { triggerSoftHaptic(); onOpenFallback(); }} aria-label="Ganti nama benda" className="rounded-full bg-surface/75 px-3 py-1 font-body text-label-sm text-on-sky-blue-tint hover:bg-surface transition-colors">
            Ganti Benda
          </button>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center gap-gutter-md py-1 overflow-y-auto">
          <div className="flex flex-col items-center text-center gap-gutter-xs shrink-0">
            <span className="font-body text-label-sm text-on-sky-blue-tint">Cerita Tersinkron</span>
            <h1 className="font-headline text-headline-lg-mobile font-bold text-on-surface">
              {activeObjectName}
            </h1>
          </div>

          <div className="w-full rounded-xl bg-surface p-gutter-lg flex flex-col gap-gutter-md shadow-sm">
            {capturedPhoto?.startsWith('data:') ? (<div className="w-full h-44 rounded-lg overflow-hidden bg-surface-soft"><img src={capturedPhoto} alt={`Foto ${activeObjectName}`} className="w-full h-full object-cover"/></div>) : (<img src={capturedPhoto || '/landing/transisi_sloth_leaf.webp'} alt={`Foto ${activeObjectName}`} className="mx-auto w-28 h-auto object-contain rounded-md"/>)}

            <p className="font-body text-body-md text-on-surface text-center">
              {streamStoryText}
              {isStreaming ? (<span className="inline-block w-1.5 h-4 ml-1 align-middle bg-sky-blue rounded-full animate-pulse"/>) : null}
            </p>

            {streamQuestion ? (<div className="w-full rounded-md bg-butter-yellow-tint text-on-butter-yellow-tint p-gutter-md flex flex-col gap-gutter-xs text-left">
                <span className="font-headline text-label-lg text-on-surface">
                  Pertanyaan Obrolan Seru:
                </span>
                <span className="font-body text-label-sm text-on-butter-yellow-tint">
                  {streamQuestion}
                </span>
              </div>) : null}
          </div>
        </main>

        <footer className="w-full pb-1 shrink-0">
          <button type="button" disabled={isStreaming || savingMemory || savedMemoryDone || !streamStoryText} onClick={onSaveMemory} className="w-full block rounded-full bg-sage-green text-white py-4 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:scale-[1.01] active:scale-[0.98] disabled:opacity-55">
            {savedMemoryDone ? 'Tersimpan di Buku Kenangan' : savingMemory ? 'Menyimpan Kenangan...' : 'Simpan ke Buku Kenangan'}
          </button>
        </footer>

        {fallbackSheetOpen ? (<FallbackObjectSheet capturedPhoto={capturedPhoto} canRetake={!activeObjectName} customObjectName={customObjectName} onCustomObjectNameChange={onCustomObjectNameChange} onClose={onCloseFallback} onSelectCategory={onSelectCategory}/>) : null}
      </div>);
    }
    // Foto Benda Camera Viewfinder (Stitch 11)
    return (<div className="relative flex-1 bg-sky-blue-tint text-on-sky-blue-tint flex flex-col justify-between px-gutter-lg py-8 gap-gutter-md overflow-hidden animate-screen-enter">
      <header className="flex items-center justify-between min-h-[40px] shrink-0">
        <button type="button" onClick={() => { triggerSoftHaptic(); onBackToReda?.(); }} aria-label="Kembali ke Fase Reda" className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-on-surface hover:bg-surface/60 transition-colors duration-state-change">
          <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">chevron_left</span>
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-md py-gutter-xs min-h-0">
        <div className="flex flex-col items-center gap-gutter-xs shrink-0">
          <span className="font-body text-label-sm text-on-sky-blue-tint">Fase Beralih</span>
          <h1 className="font-headline text-headline-lg-mobile text-on-surface">
            Potret 1 benda di dekatmu!
          </h1>
          <p className={`font-body text-body-md text-on-sky-blue-tint max-w-xs overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${cameraReady ? 'max-h-0 opacity-0' : 'max-h-20 opacity-100'}`}>
            Arahkan kamera ke benda nyata untuk membuat cerita mini bersama Ibu.
          </p>
        </div>

        <div className="w-full rounded-xl bg-on-surface text-surface p-gutter-lg flex flex-col items-center gap-gutter-md transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]">
          <div className={`relative w-full rounded-md overflow-hidden flex items-center justify-center transition-[height,background-color] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${cameraReady ? 'h-[min(340px,42dvh)] bg-black/40' : 'h-40 bg-transparent'}`}>
            <div className={`absolute inset-0 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${cameraReady ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none'}`}>
              <video ref={videoRef} autoPlay playsInline muted className={`w-full h-full object-cover ${mirrorCamera ? '-scale-x-100' : ''}`}/>
            </div>
            <div className={`flex flex-col items-center gap-2 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${cameraReady ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'}`}>
              <img src="/landing/step_03_beralih.webp" alt="Pratinjau kamera lokal untuk memotret benda nyata" className="w-36 h-auto object-contain rounded-md bg-surface p-2"/>
              {cameraUnavailable ? (<button type="button" onClick={() => fileInputRef.current?.click()} className="rounded-full bg-surface/15 text-surface px-3 py-1 font-body text-label-sm">
                  Pilih Foto dari Perangkat
                </button>) : null}
              <input ref={fileInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onUploadPhoto(e.target.files?.[0])}/>
            </div>
          </div>

          {/* Quick Fallback Chips */}
          <div className="flex flex-wrap items-center justify-center gap-gutter-xs">
            {FALLBACK_CHIPS.map((chip) => (<button key={chip} type="button" onClick={() => {
                triggerSoftHaptic();
                onSelectCategory(chip);
            }} className="rounded-full bg-surface/15 hover:bg-surface/25 text-surface px-3 py-1 font-body text-label-sm transition-colors">
                {chip}
              </button>))}
          </div>

          <button type="button" onClick={onShutterClick} className="w-full rounded-full bg-sky-blue text-white py-3.5 px-6 font-headline text-label-lg inline-flex items-center justify-center gap-gutter-sm transition-transform duration-state-change active:scale-[0.98]">
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              photo_camera
            </span>
            <span>Potret Benda</span>
          </button>
        </div>
      </main>

      <footer className="min-h-[8px]"/>

      {fallbackSheetOpen ? (<FallbackObjectSheet capturedPhoto={capturedPhoto} canRetake={!activeObjectName} customObjectName={customObjectName} onCustomObjectNameChange={onCustomObjectNameChange} onClose={onCloseFallback} onSelectCategory={onSelectCategory}/>) : null}
    </div>);
}
function FallbackObjectSheet({ capturedPhoto, canRetake, customObjectName, onCustomObjectNameChange, onClose, onSelectCategory, }) {
    const hasSnapshot = Boolean(capturedPhoto && capturedPhoto !== '/landing/step_03_beralih.webp');
    return (<div className="absolute inset-0 z-40 flex flex-col justify-end bg-on-surface/40" onClick={onClose}>
      <div className="animate-bottom-sheet w-full max-h-[88%] min-h-[68%] overflow-y-auto rounded-t-xl bg-surface p-gutter-lg pb-7 flex flex-col gap-gutter-md" onClick={(e) => e.stopPropagation()}>
        <div className="w-10 h-1 rounded-full bg-on-surface/15 mx-auto shrink-0" aria-hidden="true"/>

        <div className="relative w-full h-48 rounded-lg overflow-hidden bg-surface-soft border border-on-surface/10 flex items-center justify-center shrink-0">
          <img src={capturedPhoto || '/landing/step_03_beralih.webp'} alt="Pratinjau foto benda yang dipotret" className={hasSnapshot ? 'w-full h-full object-cover' : 'w-32 h-auto object-contain'}/>
          {canRetake ? (<button type="button" onClick={onClose} className="absolute bottom-2.5 right-2.5 rounded-full bg-on-surface/75 text-white px-3 py-1 font-body text-label-sm inline-flex items-center gap-1 hover:bg-on-surface transition-colors">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">refresh</span>
              <span>Foto Ulang</span>
            </button>) : null}
        </div>

        <h2 className="font-headline text-headline-sm text-on-surface text-center">
          Benda apa yang kamu lihat di dekatmu?
        </h2>
        <input type="text" value={customObjectName} onChange={(e) => onCustomObjectNameChange(e.target.value)} placeholder="Tulis nama benda (mis. Bantal Kuning)..." className="w-full rounded-full bg-surface-soft border border-on-surface/15 px-4 py-3 font-body text-label-lg text-on-surface focus:outline-none focus:border-sage-green shrink-0"/>
        <div className="grid grid-cols-2 gap-gutter-sm shrink-0">
          {FALLBACK_CHIPS.map((cat) => (<button key={cat} type="button" onClick={() => onSelectCategory(cat)} className="rounded-full bg-surface-soft border border-on-surface/10 py-3 px-4 font-headline text-label-lg text-on-surface active:scale-95 transition-transform">
              {cat}
            </button>))}
        </div>
        {customObjectName.trim() ? (<button type="button" onClick={() => onSelectCategory(customObjectName.trim())} className="w-full rounded-full bg-sage-green text-white py-3.5 font-headline text-label-lg shrink-0">
            Buat Cerita {customObjectName.trim()}
          </button>) : null}
      </div>
    </div>);
}
