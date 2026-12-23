/**
 * sw.js
 * Core Service Worker for Etch System PWA
 * Strategy: network-first (always try the latest files), fall back to cache when offline.
 */

const CACHE_NAME = 'etch-system-v10';
const CORE_ASSETS = [
    '/',
    '/index.html',
    '/styles.css',
    '/js/components.js',
    '/js/modals/quotation.js',
    '/js/modals/soa.js',
    '/js/modals/project.js',
    '/js/modals/finance.js',
    '/js/modals/account.js',
    '/js/modals/common.js',
    '/js/modals/ledger.js',
    '/js/modals/customer.js',
    '/js/modals/ledger-sheet.js',
    '/js/modals/inquiry.js',
    '/js/modals/website.js',
    '/js/components-mount.js',
    '/js/globals.js',
    '/js/feedback.js',
    '/js/router.js',
    '/js/ui.js',
    '/js/auth.js',
    '/js/account.js',
    '/js/privacy.js',
    '/js/dashboard.js',
    '/js/dashboard-cards.js',
    '/js/dashboard-metrics.js',
    '/js/project.js',
    '/js/ledger.js',
    '/js/ledger-calc.js',
    '/js/ledger-records.js',
    '/js/soa.js',
    '/js/inquiries.js',
    '/js/inquiry-detail.js',
    '/js/website.js',
    '/js/website-product.js',
    '/js/customer.js',
    '/js/quotation-form.js',
    '/js/quotation-history.js',
    '/js/quotation_pdf.js',
    '/js/soa_pdf.js',
    '/js/a11y.js'
];

// Install: pre-cache core assets one by one so a single missing file cannot fail the install
self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            for (const url of CORE_ASSETS) {
                try {
                    await cache.add(new Request(url, { cache: 'reload' }));
                } catch (err) {
                    console.warn('[Service Worker] Failed to cache ' + url, err);
                }
            }
        })
    );
});

// Activate: remove old caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : undefined)))
        )
    );
    self.clients.claim();
});

// Fetch: network first, cache fallback (same-origin GET only; API calls are POST and never cached)
self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    if (new URL(req.url).origin !== self.location.origin) return;

    event.respondWith(
        fetch(req)
            .then((res) => {
                if (res && res.ok) {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
                }
                return res;
            })
            .catch(async () => {
                const cached = await caches.match(req);
                if (cached) return cached;
                if (req.mode === 'navigate') return caches.match('/index.html');
                return Response.error();
            })
    );
});
