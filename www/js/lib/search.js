// ==========================================================
// LIB/SEARCH.JS
// Product search: forgiving text match (plurals, synonyms, one-letter typos and swapped letters) plus material / type filters.
// Pure functions with no page access, so the same file runs in the browser (window.EtchSearch) and in the tests.
// ==========================================================

(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.EtchSearch = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    // Different words customers use for the same thing (applied to the query AND the catalog text)
    const SYNONYMS = {
        ss: 'stainless', steel: 'stainless', inox: 'stainless',
        tarp: 'panaflex', tarpaulin: 'panaflex', banner: 'panaflex', billboard: 'panaflex',
        sticker: 'vinyl', decal: 'vinyl', label: 'vinyl',
        plaque: 'marker', nameplate: 'marker',
        lettering: 'letter', buildup: 'build up'
    };

    function normalize(s) {
        return String(s == null ? '' : s).toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, ' ').trim();
    }

    function stem(w) {
        return w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
    }

    function tokens(s) {
        const out = [];
        for (const raw of normalize(s).split(' ')) {
            if (!raw) continue;
            const w = stem(raw);
            const mapped = SYNONYMS[w] || SYNONYMS[raw] || w;
            for (const part of mapped.split(' ')) out.push(part);
        }
        return out;
    }

    // true when a and b differ by at most one inserted, deleted or changed letter
    function withinOneEdit(a, b) {
        if (a === b) return true;
        if (Math.abs(a.length - b.length) > 1) return false;
        if (a.length === b.length) { // two neighbouring letters swapped, like "brsas"
            let k = 0;
            while (k < a.length && a[k] === b[k]) k++;
            if (k + 1 < a.length && a[k] === b[k + 1] && a[k + 1] === b[k] && a.slice(k + 2) === b.slice(k + 2)) return true;
        }
        let i = 0, j = 0, edits = 0;
        while (i < a.length && j < b.length) {
            if (a[i] === b[j]) { i++; j++; continue; }
            if (++edits > 1) return false;
            if (a.length > b.length) i++;
            else if (a.length < b.length) j++;
            else { i++; j++; }
        }
        return edits + (a.length - i) + (b.length - j) <= 1;
    }

    const cache = new WeakMap();
    function index(product) {
        let ix = cache.get(product);
        if (!ix) {
            ix = {
                name: tokens(product.name),
                keywords: tokens((product.keywords || []).join(' ')),
                materials: tokens((product.materials || []).join(' ')),
                text: tokens([product.summary, product.description, product.sizes, (product.details || []).join(' ')].join(' ')),
                flatName: normalize(product.name)
            };
            cache.set(product, ix);
        }
        return ix;
    }

    function scoreToken(q, ix) {
        let best = 0;
        const check = (list, exact, prefix) => {
            for (const t of list) {
                if (t === q) best = Math.max(best, exact);
                else if (q.length >= 2 && t.startsWith(q)) best = Math.max(best, prefix);
                else if (q.length >= 5 && t.length >= 4 && withinOneEdit(q, t)) best = Math.max(best, 2);
            }
        };
        check(ix.name, 6, 4);
        check(ix.keywords, 5, 3);
        check(ix.materials, 5, 3);
        for (const t of ix.text) {
            if (t === q) best = Math.max(best, 1);
            else if (q.length >= 3 && t.startsWith(q)) best = Math.max(best, 0.5);
        }
        return best;
    }

    function scoreProduct(product, qTokens, flatQuery) {
        const ix = index(product);
        let total = 0;
        for (const q of qTokens) {
            const s = scoreToken(q, ix);
            if (s === 0) return 0; // every word must match something
            total += s;
        }
        if (flatQuery && ix.flatName.includes(flatQuery)) total += 3;
        return total;
    }

    // search(catalog, { q: 'ss letters', materials: ['Brass'], type: 'marker' }) -> products, best match first
    function search(catalog, opts) {
        const o = opts || {};
        const mats = (o.materials || []).map(m => String(m).toLowerCase());
        const qTokens = tokens(o.q);
        const flatQuery = normalize(o.q);

        const rows = [];
        catalog.forEach((p, i) => {
            if (mats.length && !(p.materials || []).some(m => mats.includes(String(m).toLowerCase()))) return;
            if (o.type && p.type !== o.type) return;
            if (!qTokens.length) { rows.push({ p, score: 0, i }); return; }
            const score = scoreProduct(p, qTokens, flatQuery);
            if (score > 0) rows.push({ p, score, i });
        });
        rows.sort((a, b) => (b.score - a.score) || ((b.p.featured ? 1 : 0) - (a.p.featured ? 1 : 0)) || (a.i - b.i));
        // no query: keep the owner's catalog order
        if (!qTokens.length) rows.sort((a, b) => a.i - b.i);
        return rows.map(r => r.p);
    }

    function facets(catalog) {
        const materials = [], types = [];
        for (const p of catalog) {
            for (const m of p.materials || []) if (!materials.includes(m)) materials.push(m);
            if (p.type && !types.includes(p.type)) types.push(p.type);
        }
        return { materials, types };
    }

    return { search, facets, normalize, tokens, withinOneEdit };
});
