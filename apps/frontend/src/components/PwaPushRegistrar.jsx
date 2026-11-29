'use client';
import { useEffect, useState } from 'react';
import { memoriesHeaders } from '@/lib/familyKey';
function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; i += 1) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}
function isIos() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || Boolean(window.navigator.standalone);
}
function sameKey(subscription, publicKeyBytes) {
    const current = subscription?.options?.applicationServerKey;
    if (!current)
        return true; // browser tidak memberi tahu kuncinya: anggap sama
    const a = new Uint8Array(current);
    if (a.length !== publicKeyBytes.length)
        return false;
    return a.every((v, i) => v === publicKeyBytes[i]);
}
async function fetchPublicKey() {
    const keyRes = await fetch('/api/push/subscribe', { cache: 'no-store' });
    const keyData = (await keyRes.json());
    return keyData.publicKey || '';
}
/** Pastikan langganan memakai kunci VAPID server saat ini, lalu kirim ke server. */
async function ensureSubscriptionSaved(registration, role, embedded) {
    const publicKey = await fetchPublicKey();
    if (!publicKey) {
        return { ok: false, reason: 'Notifikasi belum diaktifkan di server.' };
    }
    const keyBytes = urlBase64ToUint8Array(publicKey);
    let subscription = await registration.pushManager.getSubscription();
    if (subscription && !sameKey(subscription, keyBytes)) {
        // Kunci server berganti: langganan lama tidak akan pernah menerima notifikasi
        await subscription.unsubscribe().catch(() => { });
        subscription = null;
    }
    if (!subscription) {
        subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: keyBytes,
        });
    }
    const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: memoriesHeaders(embedded, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ role, subscription: subscription.toJSON() }),
    });
    if (!res.ok) {
        return { ok: false, reason: 'Gagal menyimpan langganan notifikasi ke server.' };
    }
    return { ok: true };
}
/** Dipanggil saat anak menekan "Aktifkan Nada" (meminta izin notifikasi). */
export async function subscribeToWebPush(roomCode, role = 'anak', embedded = false) {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
        if (typeof window !== 'undefined' && isIos() && !isStandalone()) {
            return {
                ok: false,
                reason: 'Di iPhone, pasang Slonest ke Layar Utama dulu (ikon Bagikan → Tambahkan ke Layar Utama), lalu buka Slonest dari ikon itu dan aktifkan nada lagi.',
            };
        }
        return { ok: false, reason: 'Browser ini belum mendukung notifikasi latar belakang. Coba pakai Chrome.' };
    }
    try {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
            return {
                ok: false,
                reason: 'Izin notifikasi ditolak. Buka pengaturan situs di browser, izinkan Notifikasi, lalu coba lagi.',
            };
        }
        const registration = await navigator.serviceWorker.ready;
        return await ensureSubscriptionSaved(registration, role, embedded);
    }
    catch {
        return { ok: false, reason: 'Tidak dapat mengaktifkan notifikasi saat ini. Coba lagi sebentar.' };
    }
}
/**
 * Dipanggil diam-diam saat aplikasi dibuka / setelah pairing: kalau izin sudah
 * pernah diberikan, perbarui langganan di server (keluarga terbaru, kunci terbaru).
 * Tidak pernah memunculkan dialog izin.
 */
export async function syncExistingWebPush(role = 'anak', embedded = false) {
    try {
        if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window))
            return { ok: false };
        if (Notification.permission !== 'granted')
            return { ok: false };
        const registration = await navigator.serviceWorker.ready;
        return await ensureSubscriptionSaved(registration, role, embedded);
    }
    catch {
        return { ok: false };
    }
}
export function PwaPushRegistrar() {
    useEffect(() => {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/sw.js').catch(() => {
                // Ignore registration errors in unsupported contexts
            });
        }
    }, []);
    return null;
}
export function InstallPwaButton() {
    const [deferredPrompt, setDeferredPrompt] = useState(null);
    const [isStandalone, setIsStandalone] = useState(true);
    const [sheetOpen, setSheetOpen] = useState(false);
    useEffect(() => {
        const standaloneMatch = window.matchMedia('(display-mode: standalone)').matches;
        const iosStandalone = Boolean(window.navigator.standalone);
        setIsStandalone(standaloneMatch || iosStandalone);
        const onBeforeInstall = (e) => {
            e.preventDefault();
            setDeferredPrompt(e);
        };
        const onAppInstalled = () => {
            setDeferredPrompt(null);
            setIsStandalone(true);
            setSheetOpen(false);
        };
        window.addEventListener('beforeinstallprompt', onBeforeInstall);
        window.addEventListener('appinstalled', onAppInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', onBeforeInstall);
            window.removeEventListener('appinstalled', onAppInstalled);
        };
    }, []);
    if (isStandalone)
        return null;
    const handleClick = async () => {
        if (deferredPrompt) {
            await deferredPrompt.prompt();
            const choice = await deferredPrompt.userChoice;
            if (choice.outcome === 'accepted') {
                setDeferredPrompt(null);
                setIsStandalone(true);
            }
            return;
        }
        setSheetOpen(true);
    };
    return (<>
      <button type="button" onClick={handleClick} className="w-full py-2.5 px-4 rounded-2xl bg-surface-card border border-border-soft text-text-secondary font-sans text-xs font-semibold flex items-center justify-center gap-1.5 hover:text-text-primary transition-colors">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          install_mobile
        </span>
        <span>Pasang Aplikasi di HP</span>
      </button>

      {/* Bottom Sheet (Not a web modal) */}
      {sheetOpen ? (<div className="absolute inset-0 z-40 flex flex-col justify-end bg-text-primary/25">
          <div className="animate-bottom-sheet rounded-t-3xl bg-surface-card p-6 flex flex-col gap-4 border-t border-border-soft">
            <div className="w-10 h-1 rounded-full bg-border-soft mx-auto" aria-hidden="true"/>
            <h2 className="font-display text-lg font-bold text-text-primary">
              Pasang Slonest di Layar Utama
            </h2>
            <p className="font-sans text-sm text-text-secondary leading-relaxed">
              Ketuk ikon Bagikan di Safari (iOS) atau menu Chrome (Android), lalu pilih{' '}
              <strong className="text-text-primary">Tambahkan ke Layar Utama</strong> agar Slonest tampil penuh tanpa address bar.
            </p>
            <button type="button" onClick={() => setSheetOpen(false)} className="w-full h-12 rounded-2xl bg-accent-tenang text-white font-sans text-sm font-bold">
              Mengerti
            </button>
          </div>
        </div>) : null}
    </>);
}
