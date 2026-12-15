const CACHE_NAME = 'mahamy-pwa-v5';
const LOCAL_SHELL_ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './icon-192.png',
    './icon-512.png'
];
const EXTERNAL_ASSETS = [
    'https://cdn.tailwindcss.com',
    'https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800;900&display=swap'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            await cache.addAll(LOCAL_SHELL_ASSETS).catch(() => {});
            await Promise.allSettled(
                EXTERNAL_ASSETS.map(async (url) => {
                    try {
                        const res = await fetch(url, { mode: 'no-cors' });
                        if (res) await cache.put(url, res);
                    } catch (e) {}
                })
            );
        }).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);

    if (url.hostname.includes('api.aladhan.com')) {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    const clone = res.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
                    return res;
                })
                .catch(() => caches.match(req))
        );
        return;
    }

    if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com') || url.hostname.includes('cdn.tailwindcss.com')) {
        event.respondWith(
            caches.match(req, { ignoreSearch: true }).then((cached) => {
                if (cached) return cached;
                return fetch(req).then((res) => {
                    if (res && (res.status === 200 || res.type === 'opaque')) {
                        const clone = res.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
                    }
                    return res;
                }).catch(() => cached);
            })
        );
        return;
    }

    event.respondWith(
        caches.match(req, { ignoreSearch: true }).then((cached) => {
            if (cached) return cached;
            return fetch(req).then((res) => {
                if (res && (res.status === 200 || res.type === 'opaque')) {
                    const clone = res.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
                }
                return res;
            }).catch(() => {
                if (req.mode === 'navigate') {
                    return caches.match('./index.html', { ignoreSearch: true });
                }
            });
        })
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const action = event.action || '';
    const notifData = event.notification.data || {};

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            for (const client of clientList) {
                if ('focus' in client) {
                    client.postMessage({
                        type: 'NOTIFICATION_ACTION',
                        action: action,
                        data: notifData
                    });
                    return client.focus();
                }
            }
            if (self.clients.openWindow) {
                const baseUrl = notifData.url || './index.html';
                const targetUrl = new URL(baseUrl, self.location.origin);
                targetUrl.searchParams.set('alarmAction', action || 'open');
                if (notifData.type) targetUrl.searchParams.set('alarmType', notifData.type);
                if (notifData.taskId) targetUrl.searchParams.set('taskId', String(notifData.taskId));
                if (notifData.prayerKey) targetUrl.searchParams.set('prayerKey', notifData.prayerKey);
                if (notifData.prayerName) targetUrl.searchParams.set('prayerName', notifData.prayerName);
                if (notifData.title) targetUrl.searchParams.set('title', notifData.title);
                if (notifData.subtitle) targetUrl.searchParams.set('subtitle', notifData.subtitle);
                if (notifData.badge) targetUrl.searchParams.set('badge', notifData.badge);
                return self.clients.openWindow(targetUrl.toString());
            }
        })
    );
});
