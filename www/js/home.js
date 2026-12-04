// ==========================================================
// HOME.JS
// Home page: fills the "Popular signage" grid from the catalog (featured products first).
// ==========================================================

(function () {
    'use strict';
    const host = document.getElementById('featured');
    const catalog = window.ETCH_CATALOG || [];
    if (!host || !catalog.length) return;
    const featured = catalog.filter(p => p.featured);
    const items = (featured.length >= 3 ? featured : catalog).slice(0, 4);
    host.textContent = '';
    for (const p of items) host.append(window.EtchUI.productCard(p, 'link'));
})();
