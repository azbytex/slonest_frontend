const CACHE_NAME = 'slonest-pwa-v6';

const REQUIRED_ASSETS = [
  '/',
  '/app',
  '/ibu',
  '/anak',
  '/kenangan',
  '/simulasi',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

const OPTIONAL_ASSETS = [
  '/models/yolov8n.onnx',
  '/sounds/gentle-chime.mp3',
  '/images/sloth_nest_avatar.png',
  '/landing/sloth_sprout_splash.webp',
  '/landing/step_03_beralih.webp',
  '/landing/step_04_simpan.webp',
  '/landing/transisi_sloth_leaf.webp',
  '/landing/bento_sloth_sleeping.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await Promise.allSettled(REQUIRED_ASSETS.map((url) => cache.add(url)));
        await Promise.allSettled(OPTIONAL_ASSETS.map((url) => cache.add(url)));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/socket.io') || url.pathname.startsWith('/api/')) return;

  // Cache-first for static models, sounds, icons, images, and landing assets
  if (
    url.pathname.startsWith('/models/') ||
    url.pathname.startsWith('/sounds/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/images/') ||
    url.pathname.startsWith('/landing/')
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  // Network-first for navigation pages
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('/anak') || caches.match('/')))
    );
  }
});

// Notifikasi dari Ibu (Ketuk Jeda / Mode Gelap). Tetap muncul walau anak sedang
// membuka aplikasi lain (TikTok, YouTube, dll). Suara = suara notifikasi bawaan HP
// (browser tidak mengizinkan suara khusus saat aplikasi tertutup); getar dibedakan.
const PUSH_STYLES = {
  ketuk: {
    tag: 'slonest-ketuk',
    vibrate: [200, 100, 200],
    requireInteraction: false,
  },
  // Mode Gelap: peringatan lebih tegas, tetap di layar sampai disentuh anak
  gelap: {
    tag: 'slonest-gelap',
    vibrate: [500, 200, 500, 200, 800],
    requireInteraction: true,
  },
};

self.addEventListener('push', (event) => {
  let payload = {
    type: 'ketuk',
    title: 'Ketukan lembut dari Ibu',
    body: 'Sebentar lagi kita main bareng Ibu, yuk!',
    url: '/anak',
    roomCode: '',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const style = PUSH_STYLES[payload.type] || PUSH_STYLES.ketuk;

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: style.tag,
      renotify: true,
      silent: false,
      vibrate: style.vibrate,
      requireInteraction: style.requireInteraction,
      data: {
        url: payload.url || '/anak',
        roomCode: payload.roomCode || '',
      },
    })
  );
});

// Focus or open /anak when user taps the gentle notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = (event.notification.data && event.notification.data.url) || '/anak';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        const clientUrl = new URL(client.url);
        if (clientUrl.pathname.startsWith('/anak') && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetPath);
      }
      return undefined;
    })
  );
});

