const CACHE_NAME = 'slonest-pwa-v4';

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
  '/images/logo-slonest.jpg',
  '/images/sloth_nest_avatar.png',
  '/images/sloth_sprout_splash.png',
  '/images/sloth_waving_hero.webp',
  '/images/sloth_hanging.png',
  '/images/sloth_hanging_open.png',
  '/images/step_01_ketuk.png',
  '/images/step_02_reda.png',
  '/images/step_03_beralih.png',
  '/images/step_04_simpan.png',
  '/images/transisi_sloth_leaf.png',
  '/images/bento_sloth_sleeping.png',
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

// Gentle Web Push handler when Ibu sends Ketuk signal
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Slonest — Sapaan Lembut Ibu',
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

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'slonest-ketuk',
      renotify: true,
      silent: false,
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

