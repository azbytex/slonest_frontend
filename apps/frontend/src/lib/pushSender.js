/**
 * Kirim notifikasi push ke semua HP satu keluarga (dipakai server.mjs untuk
 * Ketuk Jeda & Mode Gelap, dan oleh POST /api/push/send).
 * Tanpa alias "@/" agar bisa di-import langsung oleh server.mjs.
 */
import webpush from 'web-push';
import { deletePushSubscription, listPushSubscriptions } from './db.js';

let vapidReady = null;

// PENTING: Next.js MENANAM nilai `process.env.NEXT_PUBLIC_*` (akses dengan titik)
// saat build. Kalau kunci baru diisi setelah build, nilai yang tertanam kosong.
// Akses lewat nama variabel (bukan literal) agar selalu dibaca saat server jalan.
const PUBLIC_KEY_ENV = ['NEXT_PUBLIC', 'VAPID_PUBLIC_KEY'].join('_');

/** Kunci publik VAPID, dibaca saat runtime (bisa diganti tanpa build ulang). */
export function getVapidPublicKey() {
  return process.env[PUBLIC_KEY_ENV] || process.env.VAPID_PUBLIC_KEY || '';
}

function configureVapid() {
  if (vapidReady !== null) return vapidReady;
  const publicKey = getVapidPublicKey();
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    vapidReady = false;
    return false;
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:hello@slonest.app', publicKey, privateKey);
  vapidReady = true;
  return true;
}

export function isPushConfigured() {
  return configureVapid();
}

/**
 * @param {string} familyId
 * @param {{ type: 'ketuk' | 'gelap' | string, title: string, body: string, url?: string, roomCode?: string }} payload
 * @param {'anak' | 'ibu'} role
 * @returns {Promise<{ configured: boolean, total: number, sent: number }>}
 */
export async function sendFamilyPush(familyId, payload, role = 'anak') {
  if (!configureVapid()) return { configured: false, total: 0, sent: 0 };
  const subscriptions = await listPushSubscriptions(familyId, role);
  let sent = 0;
  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(subscription, JSON.stringify(payload), {
          // Ketukan yang sudah lewat 10 menit tidak relevan lagi
          TTL: 600,
          // Minta HP mengirimkan segera walau sedang hemat baterai
          urgency: 'high',
        });
        sent += 1;
      } catch (err) {
        const status = Number(err?.statusCode || 0);
        if (status === 404 || status === 410) {
          // Langganan sudah tidak berlaku (notifikasi dimatikan / app dihapus)
          await deletePushSubscription(subscription.endpoint).catch(() => {});
        } else {
          console.error('[push] gagal kirim:', status || err?.message);
        }
      }
    })
  );
  return { configured: true, total: subscriptions.length, sent };
}
