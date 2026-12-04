// ==========================================================
// SITE.JS
// Shared page helpers: current-page highlight, footer contact list, year, image fallback, and the product card
// used by both the home page and the products page. Loaded on every page after data/site.js.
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

    // mode 'link': Details goes to products.html#slug.  mode 'button': a button the products page handles.
    function productCard(p, mode) {
        const thumb = el('div', { class: 'thumb', 'data-material': (p.materials || [])[0] || '', 'data-type': p.type || '', role: 'img', 'aria-label': p.name });
        if (p.image) thumb.append(el('img', { src: p.image, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' }));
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

        // footer contact list: only what the owner filled in data/site.js
        const list = document.getElementById('contact-list');
        const c = SITE.contact || {};
        if (list && (c.phone || c.email || c.messenger || c.facebook)) {
            list.textContent = '';
            if (c.phone) list.append(el('li', {}, 'Call or text: ', el('a', { href: 'tel:' + c.phone.replace(/[^\d+]/g, '') }, c.phone)));
            if (c.email) list.append(el('li', {}, el('a', { href: 'mailto:' + c.email }, c.email)));
            if (c.messenger) list.append(el('li', {}, el('a', { href: c.messenger, rel: 'noopener' }, 'Message us on Messenger')));
            if (c.facebook) list.append(el('li', {}, el('a', { href: c.facebook, rel: 'noopener' }, 'Facebook page')));
            list.append(el('li', {}, el('a', { href: 'quote.html' }, 'Send a quote request')));
        }

        // a broken photo should disappear, not show a broken-image icon
        document.querySelectorAll('img[data-hide-on-error]').forEach(img => {
            const hide = () => { img.hidden = true; };
            if (img.complete && img.naturalWidth === 0) hide();
            img.addEventListener('error', hide);
        });
    }

    window.EtchUI = { el, productCard };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
