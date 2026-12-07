// ==========================================================
// SITE.JS
// Shared page helpers: current-page highlight, footer contact list, year, image fallback, logo and favicon,
// home photos, and the product card used by the home page and the products page.
// Loaded on every page after data/site.js. Live settings arrive through js/catalog-loader.js (EtchCatalog).
// ==========================================================

(function () {
    'use strict';
    const SITE = window.ETCH_SITE || {};
    const TYPES = window.ETCH_TYPES || {};

    // el('a', { href: '/x', class: 'btn' }, 'text', childNode): builds elements with textContent only (never innerHTML)
    function el(tag, props, ...children) {
        const node = document.createElement(tag);
        for (const [k, v] of Object.entries(props || {})) {
            if (v === false || v == null) continue;
            node.setAttribute(k, v === true ? '' : String(v));
        }
        for (const c of children) {
            if (c == null) continue;
            node.append(c.nodeType ? c : document.createTextNode(String(c)));
        }
        return node;
    }

    const media = (url, w) => (window.EtchMedia ? window.EtchMedia.mediaUrl(url, { w }) : url);
    const isHttps = (u) => typeof u === 'string' && /^https:\/\//i.test(u);
    // an address on the Worker (the quote form's address is its base), or '' when the Worker is not set up
    function apiUrl(path) { try { return SITE.inquiryUrl ? new URL(path, SITE.inquiryUrl).href : ''; } catch (e) { return ''; } }

    // mode 'link': Details goes to products.html#slug.  mode 'button': a button the products page handles.
    function productCard(p, mode) {
        const thumb = el('div', { class: 'thumb', 'data-material': (p.materials || [])[0] || '', 'data-type': p.type || '', role: 'img', 'aria-label': p.name });
        if (isHttps(p.image)) thumb.append(el('img', { src: media(p.image, 640), alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }));
        const tags = el('ul', { class: 'tags' });
        for (const m of p.materials || []) tags.append(el('li', {}, m));
        if (TYPES[p.type]) tags.append(el('li', {}, TYPES[p.type]));
        const details = mode === 'button'
            ? el('button', { class: 'btn btn-small', type: 'button', 'data-slug': p.slug }, 'Details')
            : el('a', { class: 'btn btn-small', href: 'products.html#' + p.slug }, 'Details');
        const quote = el('a', { class: 'btn btn-small btn-ghost', href: 'quote.html?product=' + encodeURIComponent(p.slug) }, 'Get a quote');
        return el('article', { class: 'card' }, thumb,
            el('div', { class: 'card-body' }, el('h3', {}, p.name), tags, el('p', {}, p.summary), el('div', { class: 'card-actions' }, details, quote)));
    }

    // footer contact list: only what has been filled in (https links only; phone and email are built here)
    function renderContact(c) {
        const list = document.getElementById('contact-list');
        if (!list) return;
        list.textContent = '';
        const phone = String(c.phone || '').replace(/[^0-9+()\-\s]/g, '').trim();
        if (phone) list.append(el('li', {}, 'Call or text: ', el('a', { href: 'tel:' + phone.replace(/[^\d+]/g, '') }, phone)));
        if (/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(c.email || '')) list.append(el('li', {}, el('a', { href: 'mailto:' + c.email }, c.email)));
        if (isHttps(c.messenger)) list.append(el('li', {}, el('a', { href: c.messenger, rel: 'noopener' }, 'Message us on Messenger')));
        if (isHttps(c.facebook)) list.append(el('li', {}, el('a', { href: c.facebook, rel: 'noopener' }, 'Facebook page')));
        list.append(el('li', {}, el('a', { href: 'quote.html' }, 'Send a quote request')));
    }

    // the portal's logo 1 becomes the header logo, footer logo, favicon and home-screen icon
    function applyLogo() {
        const small = apiUrl('logo?s=96');
        if (!small) return;
        const mark = document.querySelector('.site-header .mark');
        if (mark && !mark.classList.contains('has-logo')) {
            const img = el('img', { src: small, alt: '', width: '38', height: '38', decoding: 'async' });
            img.addEventListener('error', () => { mark.classList.remove('has-logo'); mark.textContent = 'E'; });
            mark.textContent = '';
            mark.classList.add('has-logo');
            mark.append(img);
        }
        const foot = document.getElementById('footer-logo');
        if (foot && !foot.getAttribute('src')) { foot.addEventListener('error', () => { foot.hidden = true; }); foot.src = small; foot.hidden = false; }
        let icon = document.querySelector('link[rel~="icon"]');
        if (!icon) { icon = el('link', { rel: 'icon' }); document.head.append(icon); }
        icon.setAttribute('href', apiUrl('logo?s=64'));
        icon.removeAttribute('type');
        if (!document.querySelector('link[rel="apple-touch-icon"]')) document.head.append(el('link', { rel: 'apple-touch-icon', href: apiUrl('logo?s=192') }));
    }

    function setPhoto(id, url, w) {
        const img = document.getElementById(id);
        if (!img || !isHttps(url)) return;
        const next = media(url, w);
        if (img.getAttribute('src') !== next) img.setAttribute('src', next);
    }

    function applySettings(data) {
        const s = (data && data.settings) || {};
        renderContact(s.contact || {});
        if (s.hasLogo) applyLogo();
        setPhoto('hero-photo', s.heroImage, 1000);
        setPhoto('about-photo', s.aboutImage, 900);
    }

    function init() {
        // highlight the current page in the header (the header HTML is identical on every page)
        const here = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index';
        document.querySelectorAll('.nav a').forEach(a => {
            const href = a.getAttribute('href');
            if (href.includes('#')) return;
            if (href.replace(/\.html$/, '') === here) a.setAttribute('aria-current', 'page');
        });

        const year = document.getElementById('year');
        if (year) year.textContent = new Date().getFullYear();

        // contact details, logo and photos: built-in values first, live values when they arrive
        if (window.EtchCatalog) window.EtchCatalog.subscribe(applySettings);
        else applySettings({ settings: { contact: SITE.contact || {} } });

        // a broken photo should disappear, not show a broken-image icon
        document.querySelectorAll('img[data-hide-on-error]').forEach(img => {
            const hide = () => { img.hidden = true; };
            if (img.complete && img.naturalWidth === 0) hide();
            img.addEventListener('error', hide);
        });
    }

    window.EtchUI = { el, productCard, apiUrl, isHttps };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
