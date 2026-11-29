'use client';
import { useEffect, useState } from 'react';
import { getFamilyKey, isValidFamilyKey, setFamilyKey } from '@/lib/familyKey';
import { triggerSoftHaptic } from '@/lib/haptics';
function formatRecoveryCode(key) {
    return key.toUpperCase().match(/.{1,4}/g)?.join('-') ?? '';
}
function normalizeRecoveryCode(input) {
    return String(input || '').toLowerCase().replace(/[^a-f0-9]/g, '');
}
export function IbuSettingsView({ settings, embedded = false, onBack, onSave, onDisconnect, onFamilyKeyRestored, }) {
    const [redaDurationMin, setRedaDurationMin] = useState(settings.redaDurationMin);
    const [negoAllowed, setNegoAllowed] = useState(settings.negoAllowed);
    const [localDetectionEnabled, setLocalDetectionEnabled] = useState(settings.localDetectionEnabled);
    const [savedToast, setSavedToast] = useState(false);
    // Kode pemulihan = kunci keluarga, agar Buku Kenangan bisa dibuka lagi di HP baru
    const [familyKey, setFamilyKeyState] = useState('');
    const [showRecovery, setShowRecovery] = useState(false);
    const [recoveryCopied, setRecoveryCopied] = useState(false);
    const [restoreOpen, setRestoreOpen] = useState(false);
    const [restoreInput, setRestoreInput] = useState('');
    const [restoreError, setRestoreError] = useState('');
    useEffect(() => {
        setFamilyKeyState(getFamilyKey(embedded));
    }, [embedded]);
    const handleCopyRecovery = async () => {
        if (!familyKey)
            return;
        triggerSoftHaptic();
        try {
            await navigator.clipboard.writeText(formatRecoveryCode(familyKey));
            setRecoveryCopied(true);
            window.setTimeout(() => setRecoveryCopied(false), 1800);
        }
        catch {
            setShowRecovery(true);
        }
    };
    const handleRestore = () => {
        const key = normalizeRecoveryCode(restoreInput);
        if (!isValidFamilyKey(key)) {
            setRestoreError('Kode pemulihan berisi 32 huruf/angka. Periksa lagi ya.');
            return;
        }
        triggerSoftHaptic(16);
        setFamilyKey(key, embedded);
        setFamilyKeyState(key);
        setRestoreInput('');
        setRestoreError('');
        setRestoreOpen(false);
        onFamilyKeyRestored?.(key);
    };
    const handleSaveClick = () => {
        triggerSoftHaptic(14);
        onSave({
            redaDurationMin,
            negoAllowed,
            localDetectionEnabled,
        });
        setSavedToast(true);
        window.setTimeout(() => setSavedToast(false), 2000);
    };
    return (<div className="flex-1 bg-surface flex flex-col justify-between px-gutter-lg py-8 gap-gutter-lg overflow-hidden animate-screen-enter">
      {/* Minimal Top Bar */}
      <header className="flex items-center justify-between">
        <button type="button" onClick={() => {
            triggerSoftHaptic();
            onBack();
        }} aria-label="Kembali ke Mode Ibu" className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-on-surface hover:bg-surface-soft transition-colors duration-state-change">
          <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
            chevron_left
          </span>
        </button>

        {savedToast ? (<span className="rounded-full bg-mint-meadow-tint text-on-mint-meadow-tint px-3 py-1 font-body text-label-sm">
            Tersimpan
          </span>) : null}
      </header>

      {/* Main Settings Content */}
      <main className="flex-1 flex flex-col gap-gutter-lg overflow-y-auto">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile text-on-surface">
            Pengaturan Mode Ibu
          </h1>
          <p className="font-body text-body-md text-on-surface-muted">
            Sesuaikan ritme jeda yang nyaman untuk anak.
          </p>
        </div>

        {/* Setting 1: Durasi Waktu Reda */}
        <section aria-label="Durasi Waktu Reda" className="flex flex-col gap-gutter-sm pt-gutter-xs">
          <div className="flex items-center justify-between">
            <span className="font-headline text-label-lg text-on-surface">
              Durasi Waktu Reda
            </span>
            <span className="font-body text-label-sm text-on-surface-muted tabular-nums">
              {redaDurationMin} Menit
            </span>
          </div>
          <div className="grid grid-cols-3 gap-gutter-sm">
            {[1, 2, 3].map((mins) => {
            const active = redaDurationMin === mins;
            return (<button key={mins} type="button" onClick={() => {
                    triggerSoftHaptic();
                    setRedaDurationMin(mins);
                }} className={active
                    ? 'rounded-full bg-sage-green text-white py-2.5 font-body text-label-lg transition-colors duration-state-change'
                    : 'rounded-full border border-on-surface/15 bg-surface text-on-surface py-2.5 font-body text-label-lg transition-colors duration-state-change hover:bg-surface-soft'}>
                  {mins} Menit
                </button>);
        })}
          </div>
        </section>

        {/* Setting 2: Izin Nego & Deteksi Benda Lokal */}
        <section aria-label="Preferensi jeda anak" className="flex flex-col gap-gutter-sm">
          <button type="button" role="switch" aria-checked={negoAllowed} onClick={() => {
            triggerSoftHaptic();
            setNegoAllowed((prev) => !prev);
        }} className="w-full rounded-full bg-surface border border-on-surface/15 pl-5 pr-3 py-3 flex items-center justify-between gap-gutter-md transition-colors duration-state-change">
            <div className="flex flex-col items-start text-left">
              <span className="font-headline text-label-lg text-on-surface">Izin Nego 2 Menit</span>
              <span className="font-body text-label-sm text-on-surface-muted">
                Maksimal 1x per sesi jeda
              </span>
            </div>
            <span className={`w-12 h-7 rounded-full p-1 inline-flex items-center transition-colors duration-state-change shrink-0 ${negoAllowed ? 'bg-sage-green' : 'bg-on-surface/15'}`}>
              <span className={`w-5 h-5 rounded-full bg-surface transition-transform duration-state-change ${negoAllowed ? 'translate-x-5' : 'translate-x-0'}`}/>
            </span>
          </button>

          <button type="button" role="switch" aria-checked={localDetectionEnabled} onClick={() => {
            triggerSoftHaptic();
            setLocalDetectionEnabled((prev) => !prev);
        }} className="w-full rounded-full bg-surface border border-on-surface/15 pl-5 pr-3 py-3 flex items-center justify-between gap-gutter-md transition-colors duration-state-change">
            <div className="flex flex-col items-start text-left">
              <span className="font-headline text-label-lg text-on-surface">Deteksi Benda Lokal</span>
              <span className="font-body text-label-sm text-on-surface-muted">
                Diproses di HP tanpa server
              </span>
            </div>
            <span className={`w-12 h-7 rounded-full p-1 inline-flex items-center transition-colors duration-state-change shrink-0 ${localDetectionEnabled ? 'bg-sage-green' : 'bg-on-surface/15'}`}>
              <span className={`w-5 h-5 rounded-full bg-surface transition-transform duration-state-change ${localDetectionEnabled ? 'translate-x-5' : 'translate-x-0'}`}/>
            </span>
          </button>
        </section>

        {/* Setting 3: Kode Pemulihan Buku Kenangan */}
        <section aria-label="Kode Pemulihan Buku Kenangan" className="flex flex-col gap-gutter-sm">
          <div className="flex flex-col gap-1">
            <span className="font-headline text-label-lg text-on-surface">Kode Pemulihan</span>
            <span className="font-body text-label-sm text-on-surface-muted">
              Simpan kode ini. Dipakai untuk membuka Buku Kenangan lagi kalau ganti HP atau data browser terhapus. Jangan dibagikan.
            </span>
          </div>

          {familyKey ? (<div className="rounded-3xl border border-on-surface/15 bg-surface px-4 py-3 flex items-center justify-between gap-gutter-sm">
              <code className="font-body text-label-sm text-on-surface tabular-nums break-all select-all">
                {showRecovery ? formatRecoveryCode(familyKey) : '••••-••••-••••-••••-••••-••••-••••-••••'}
              </code>
              <div className="flex items-center gap-1 shrink-0">
                <button type="button" onClick={() => setShowRecovery((prev) => !prev)} aria-label={showRecovery ? 'Sembunyikan kode' : 'Tampilkan kode'} className="w-9 h-9 rounded-full inline-flex items-center justify-center text-on-surface-muted hover:bg-surface-soft">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {showRecovery ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
                <button type="button" onClick={handleCopyRecovery} aria-label="Salin kode pemulihan" className="w-9 h-9 rounded-full inline-flex items-center justify-center text-on-surface-muted hover:bg-surface-soft">
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {recoveryCopied ? 'check' : 'content_copy'}
                  </span>
                </button>
              </div>
            </div>) : (<p className="font-body text-label-sm text-on-surface-muted">
              Kode dibuat otomatis saat HP Ibu membuat kode sambung.
            </p>)}

          {restoreOpen ? (<div className="flex flex-col gap-gutter-xs">
              <input type="text" inputMode="text" autoComplete="off" spellCheck={false} value={restoreInput} onChange={(e) => {
                setRestoreInput(e.target.value);
                setRestoreError('');
            }} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" aria-label="Masukkan kode pemulihan" className="w-full rounded-full border border-on-surface/15 bg-surface px-5 py-3 font-body text-label-sm text-on-surface uppercase tabular-nums"/>
              {restoreError ? (<span className="font-body text-label-sm text-warm-coral">{restoreError}</span>) : (<span className="font-body text-label-sm text-on-surface-muted">
                  Kode sambung akan diganti, lalu sambungkan ulang HP Anak.
                </span>)}
              <div className="grid grid-cols-2 gap-gutter-sm">
                <button type="button" onClick={() => {
                setRestoreOpen(false);
                setRestoreInput('');
                setRestoreError('');
            }} className="rounded-full border border-on-surface/15 bg-surface text-on-surface py-2.5 font-body text-label-lg hover:bg-surface-soft">
                  Batal
                </button>
                <button type="button" onClick={handleRestore} className="rounded-full bg-sage-green text-white py-2.5 font-body text-label-lg">
                  Pulihkan
                </button>
              </div>
            </div>) : (<button type="button" onClick={() => setRestoreOpen(true)} className="self-start rounded-full px-1 py-1 font-body text-label-sm text-sage-green underline underline-offset-4">
              Pulihkan dari HP lama
            </button>)}
        </section>
      </main>

      {/* Bottom Save + Disconnect Actions */}
      <footer className="w-full flex flex-col gap-gutter-sm pt-gutter-md pb-1">
        <button type="button" onClick={handleSaveClick} className="w-full rounded-full bg-sage-green text-white py-4 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:scale-[1.01] active:scale-[0.98]">
          Simpan Pengaturan
        </button>
        <button type="button" onClick={() => {
            triggerSoftHaptic(18);
            onDisconnect();
        }} className="w-full rounded-full bg-warm-coral-tint text-on-warm-coral-tint py-3.5 px-gutter-lg font-headline text-label-lg text-center transition-transform duration-state-change hover:scale-[1.01] active:scale-[0.98]">
          Putuskan Sambungan
        </button>
      </footer>
    </div>);
}
