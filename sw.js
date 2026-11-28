// Crown & Anchor Game Service Worker
// Strategy: network-first for the app shell (so design/code updates land immediately),
// cache-first for static assets (images/fonts). Anything cached from a previous
// version is deleted on activate. The cache name MUST be bumped with every release.
const CACHE_NAME = 'crown-anchor-v2.0.0';
const SHELL = [
    '/',
    '/index.html',
    '/style.css',
    '/script.js',
    '/site.webmanifest',
    '/favicon.ico'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(SHELL))
            .catch((error) => console.error('Crown & Anchor: Cache install failed', error))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    const isShell = req.destination === 'document' ||
        /\.(?:html|css|js)$/.test(url.pathname) ||
        url.pathname === '/';

    if (isShell) {
        // Network first: always try to show the newest design, fall back to cache offline.
        event.respondWith(
            fetch(req)
                .then((response) => {
                    if (response && response.status === 200 && response.type === 'basic') {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
                    }
                    return response;
                })
                .catch(() => caches.match(req).then((hit) => hit || caches.match('/index.html')))
        );
        return;
    }

    // Static assets: cache-first, then network.
    event.respondWith(
        caches.match(req).then((hit) => {
            if (hit) return hit;
            return fetch(req).then((response) => {
                if (!response || response.status !== 200 || response.type !== 'basic') return response;
                const copy = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
                return response;
            });
        })
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((names) => Promise.all(names.map((name) => (name !== CACHE_NAME ? caches.delete(name) : null))))
            .then(() => self.clients.claim())
    );
});

// Background sync for analytics (when online)
self.addEventListener('sync', (event) => {
    if (event.tag === 'analytics-sync') {
        event.waitUntil(syncAnalytics());
    }
});

async function syncAnalytics() {
    // Sync any pending analytics data when back online
    console.log('Crown & Anchor: Syncing analytics data');
}