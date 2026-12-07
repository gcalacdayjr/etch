// ==========================================================
// PRODUCTS-PAGE.JS
// Products page: live search, material/type filters, results grid, and the product details dialog.
// State lives in the address (?q=&material=&type=, #product-slug) so every view can be shared or bookmarked.
// The product list can change while the page is open (live data arrives): everything is rebuilt from it.
// ==========================================================

(function () {
    'use strict';
    const { el, productCard } = window.EtchUI;
    const TYPES = window.ETCH_TYPES || {};
    const Search = window.EtchSearch;
    const media = (u, w) => (window.EtchMedia ? window.EtchMedia.mediaUrl(u, { w }) : u);

    const $ = (id) => document.getElementById(id);
    const input = $('q'), grid = $('results'), count = $('count'), empty = $('empty');
    const dialog = $('product-dialog');

    let catalog = [];
    let facets = { materials: [], types: [] };
    let openSlug = '';

    const params = new URLSearchParams(location.search);
    const state = {
        q: params.get('q') || '',
        materials: (params.get('material') || '').split(',').filter(Boolean),
        type: params.get('type') || ''
    };
    input.value = state.q;

    // ---------- filter chips ----------
    function buildChips(hostId, items, labelFor, isOn, toggle) {
        const host = $(hostId);
        host.querySelectorAll('.chip[data-value]').forEach(c => c.remove());
        for (const item of items) {
            const b = el('button', { class: 'chip', type: 'button', 'aria-pressed': String(isOn(item)) }, labelFor(item));
            b.addEventListener('click', () => { toggle(item); syncChips(); render(); });
            b.dataset.value = item;
            host.append(b);
        }
    }
    function syncChips() {
        document.querySelectorAll('#material-chips .chip[data-value]').forEach(b => b.setAttribute('aria-pressed', String(state.materials.includes(b.dataset.value))));
        document.querySelectorAll('#type-chips .chip[data-value]').forEach(b => b.setAttribute('aria-pressed', String(state.type === b.dataset.value)));
    }
    function rebuildChips() {
        // forget filters that no longer exist (an unknown value in the address, or a product that was removed)
        state.materials = state.materials.filter(m => facets.materials.includes(m));
        if (state.type && !facets.types.includes(state.type)) state.type = '';
        buildChips('material-chips', facets.materials, m => m, m => state.materials.includes(m),
            m => { state.materials = state.materials.includes(m) ? state.materials.filter(x => x !== m) : [...state.materials, m]; });
        buildChips('type-chips', facets.types, t => TYPES[t] || t, t => state.type === t,
            t => { state.type = state.type === t ? '' : t; });
    }

    // ---------- results ----------
    function syncUrl() {
        const p = new URLSearchParams();
        if (state.q) p.set('q', state.q);
        if (state.materials.length) p.set('material', state.materials.join(','));
        if (state.type) p.set('type', state.type);
        const qs = p.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    }

    function render() {
        const results = Search.search(catalog, state);
        grid.textContent = '';
        for (const p of results) grid.append(productCard(p, 'button'));
        const filtered = state.q || state.materials.length || state.type;
        count.textContent = results.length
            ? `${results.length} ${results.length === 1 ? 'product' : 'products'}${filtered ? ' found' : ''}`
            : '';
        empty.hidden = results.length > 0;
        syncUrl();
    }

    let timer;
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { state.q = input.value.trim(); render(); }, 120); });
    $('search-form').addEventListener('submit', (e) => { e.preventDefault(); state.q = input.value.trim(); render(); });
    $('reset').addEventListener('click', () => { state.q = ''; state.materials = []; state.type = ''; input.value = ''; syncChips(); render(); input.focus(); });

    // ---------- details dialog ----------
    let opener = null;
    function fillDialog(p) {
        $('dlg-title').textContent = p.name;
        const tags = $('dlg-tags'); tags.textContent = '';
        for (const m of p.materials || []) tags.append(el('li', {}, m));
        if (TYPES[p.type]) tags.append(el('li', {}, TYPES[p.type]));
        $('dlg-desc').textContent = p.description || p.summary;
        const list = $('dlg-details'); list.textContent = '';
        for (const d of p.details || []) list.append(el('li', {}, d));
        list.hidden = !(p.details || []).length;
        $('dlg-sizes').textContent = p.sizes || '';
        $('dlg-quote').href = 'quote.html?product=' + encodeURIComponent(p.slug);
        const pic = $('dlg-image');
        if (pic) { if (window.EtchUI.isHttps(p.image)) { pic.src = media(p.image, 800); pic.hidden = false; } else { pic.hidden = true; pic.removeAttribute('src'); } }
    }
    function openProduct(slug, from) {
        const p = catalog.find(x => x.slug === slug);
        if (!p) return false;
        opener = from || opener;
        openSlug = slug;
        fillDialog(p);
        if (typeof dialog.showModal === 'function') { if (!dialog.open) dialog.showModal(); } else dialog.setAttribute('open', '');
        history.replaceState(null, '', location.pathname + location.search + '#' + p.slug);
        return true;
    }
    function closeProduct() {
        if (!dialog.open) return;
        if (typeof dialog.close === 'function') dialog.close();
        else { dialog.removeAttribute('open'); dialog.dispatchEvent(new Event('close')); } // very old browsers
    }
    dialog.addEventListener('close', () => {
        openSlug = '';
        history.replaceState(null, '', location.pathname + location.search);
        if (opener && document.contains(opener)) opener.focus();
    });
    dialog.addEventListener('click', (e) => { if (e.target === dialog) closeProduct(); }); // tap on the dark area
    $('dlg-close').addEventListener('click', closeProduct);
    grid.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-slug]');
        if (b) openProduct(b.dataset.slug, b);
    });
    window.addEventListener('hashchange', () => { const s = location.hash.slice(1); if (s) openProduct(s); });

    // ---------- data (built-in first, live when it arrives) ----------
    window.EtchCatalog.subscribe(function (data) {
        catalog = data.products || [];
        facets = Search.facets(catalog);
        rebuildChips();
        render();
        if (openSlug) { // a product is open: show its newest text, or close it if it was removed
            if (catalog.some(p => p.slug === openSlug)) openProduct(openSlug); else closeProduct();
        } else if (location.hash.length > 1) {
            openProduct(location.hash.slice(1)); // a shared link to a product that only the live list has
        }
    });
})();
