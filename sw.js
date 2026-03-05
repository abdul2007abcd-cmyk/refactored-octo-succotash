// Arabic Quest PWA — Service Worker
// Version: 1.0.0

const CACHE_NAME = 'arabic-quest-v1';
const STATIC_CACHE = 'arabic-quest-static-v1';
const FONT_CACHE = 'arabic-quest-fonts-v1';

// Assets to cache on install
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

// Google Fonts to cache
const FONT_URLS = [
  'https://fonts.googleapis.com/css2?family=Baloo+2:wght@400;600;700;800&family=Amiri:ital,wght@0,400;0,700;1,400&display=swap',
];

// ── INSTALL: cache static assets ──
self.addEventListener('install', event => {
  console.log('[SW] Installing Arabic Quest v1...');
  event.waitUntil(
    Promise.all([
      caches.open(STATIC_CACHE).then(cache => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      }),
      caches.open(FONT_CACHE).then(cache => {
        console.log('[SW] Caching fonts');
        return Promise.allSettled(
          FONT_URLS.map(url => cache.add(url).catch(e => console.warn('[SW] Font cache miss:', url)))
        );
      }),
    ]).then(() => self.skipWaiting())
  );
});

// ── ACTIVATE: clean old caches ──
self.addEventListener('activate', event => {
  console.log('[SW] Activating Arabic Quest v1...');
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => ![STATIC_CACHE, FONT_CACHE].includes(key))
          .map(key => {
            console.log('[SW] Deleting old cache:', key);
            return caches.delete(key);
          })
      )
    ).then(() => self.clients.claim())
  );
});

// ── FETCH: serve from cache, fallback to network ──
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // Font requests — cache first
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then(cache =>
        cache.match(request).then(cached => {
          if (cached) return cached;
          return fetch(request).then(response => {
            if (response && response.status === 200) {
              cache.put(request, response.clone());
            }
            return response;
          }).catch(() => cached); // serve stale if network fails
        })
      )
    );
    return;
  }

  // Static assets — cache first, then network
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(cache =>
        cache.match(request).then(cached => {
          if (cached) {
            // Background refresh
            fetch(request).then(response => {
              if (response && response.status === 200) {
                cache.put(request, response.clone());
              }
            }).catch(() => {});
            return cached;
          }
          // Network fallback
          return fetch(request).then(response => {
            if (response && response.status === 200) {
              cache.put(request, response.clone());
            }
            return response;
          }).catch(() => {
            // Offline fallback to index.html
            return cache.match('/index.html');
          });
        })
      )
    );
    return;
  }
});

// ── BACKGROUND SYNC (for score saving) ──
self.addEventListener('sync', event => {
  if (event.tag === 'sync-progress') {
    console.log('[SW] Background sync: progress');
    // In a real app, you'd POST to a server here
  }
});

// ── PUSH NOTIFICATIONS ──
self.addEventListener('push', event => {
  const data = event.data ? event.data.json() : {};
  const options = {
    body: data.body || '🌙 Time to practice Arabic!',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-96.png',
    vibrate: [100, 50, 100],
    data: { url: '/' },
    actions: [
      { action: 'play', title: '🚀 Play Now' },
      { action: 'dismiss', title: 'Later' }
    ]
  };
  event.waitUntil(
    self.registration.showNotification(data.title || 'Arabic Quest 🌙', options)
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  if (event.action === 'play' || !event.action) {
    event.waitUntil(clients.openWindow('/'));
  }
});
