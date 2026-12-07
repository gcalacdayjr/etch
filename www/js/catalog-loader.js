// ==========================================================
// CATALOG-LOADER.JS
// Gives every page the product list, photos, contact details and referrer names.
// Shows the built-in list (data/catalog.js) or the last saved copy INSTANTLY, then quietly swaps in the live
// list from the Worker (GET /catalog). If the live list cannot be reached the site simply keeps what it has.
// Pages call EtchCatalog.subscribe(fn): fn runs now and again whenever newer data arrives.
// ==========================================================

(function () {
    'use strict';
    const SITE = window.ETCH_SITE || {};
    const KEY = 'etch_catalog_v1';
    const FRESH_MS = 10 * 60 * 1000;           // a saved copy this young is used without asking the server
    const TIMEOUT_MS = Number(SITE.catalogTimeoutMs) || 4000;
    const subs = [];

    const isHttps = (u) => typeof u === 'string' && /^https:\/\//i.test(u.trim());
    const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

    function staticData() {
        return {
            source: 'static',
            products: (window.ETCH_CATALOG || []).slice(),
            settings: { heroImage: '', aboutImage: '', hasLogo: false, contact: SITE.contact || {} },
            referrers: []
        };
    }

    // Accepts the Worker's JSON and keeps only what is safe and well-formed. Returns null if it is unusable.
    function normalize(raw) {
        if (!raw || raw.success !== true || !Array.isArray(raw.products)) return null;
        const products = [];
        for (const p of raw.products) {
            if (!p || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(p.slug)) || !str(p.name, 120) || !str(p.type, 30)) continue;
            const materials = (Array.isArray(p.materials) ? p.materials : []).map(m => str(m, 60)).filter(Boolean);
            if (!materials.length) continue;
            products.push({
                slug: p.slug, name: str(p.name, 120), type: str(p.type, 30), materials,
                summary: str(p.summary, 300), description: str(p.description, 2000), sizes: str(p.sizes, 300),
                details: (Array.isArray(p.details) ? p.details : []).map(d => str(d, 200)).filter(Boolean).slice(0, 12),
                keywords: (Array.isArray(p.keywords) ? p.keywords : []).map(k => str(k, 40)).filter(Boolean).slice(0, 30),
                featured: !!p.featured, image: isHttps(p.image) ? p.image.trim() : ''
            });
        }
        const s = raw.settings || {}, c = s.contact || {};
        const phone = str(c.phone, 30).replace(/[^0-9+()\-\s]/g, '').replace(/\s+/g, ' ').trim();
        const email = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(str(c.email, 120)) ? str(c.email, 120) : '';
        const seen = new Set(), referrers = [];
        for (const n of (Array.isArray(raw.referrers) ? raw.referrers : [])) {
            const name = str(n, 80);
            if (name && !seen.has(name.toLowerCase()) && referrers.length < 100) { seen.add(name.toLowerCase()); referrers.push(name); }
        }
        return {
            // an empty live list is treated as "not set up yet": keep the built-in products
            products: products.length ? products : (window.ETCH_CATALOG || []).slice(),
            settings: {
                heroImage: isHttps(s.heroImage) ? s.heroImage.trim() : '', aboutImage: isHttps(s.aboutImage) ? s.aboutImage.trim() : '',
                hasLogo: s.hasLogo === true,
                contact: { phone, email, messenger: isHttps(c.messenger) ? c.messenger.trim() : '', facebook: isHttps(c.facebook) ? c.facebook.trim() : '' }
            },
            referrers
        };
    }

    let current = staticData();

    function emit() {
        for (const fn of subs) { try { fn(current); } catch (e) { console.error('catalog subscriber failed', e); } }
    }

    function subscribe(fn) {
        subs.push(fn);
        try { fn(current); } catch (e) { console.error('catalog subscriber failed', e); }
    }

    function readCache() {
        try {
            const o = JSON.parse(localStorage.getItem(KEY));
            if (o && typeof o.t === 'number') { const d = normalize({ success: true, ...o.data }); if (d) return { t: o.t, data: d, raw: o.data }; }
        } catch (e) { /* no saved copy */ }
        return null;
    }

    async function fetchLive() {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
        try {
            const res = await fetch(new URL('catalog', SITE.inquiryUrl).href, { signal: ctl.signal });
            if (!res.ok) return;
            const raw = await res.json();
            const data = normalize(raw);
            if (!data) return;
            try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), data: { products: raw.products, settings: raw.settings, referrers: raw.referrers } })); } catch (e) { /* storage full or blocked */ }
            current = { source: 'live', ...data };
            emit();
        } catch (e) { /* offline, slow or down: keep what we have */ } finally { clearTimeout(timer); }
    }

    if (SITE.inquiryUrl) {
        const cache = readCache();
        if (cache) current = { source: 'cache', ...cache.data };
        if (!cache || Date.now() - cache.t > FRESH_MS) fetchLive();
    }

    window.EtchCatalog = { subscribe, normalize, get: () => current };
})();
