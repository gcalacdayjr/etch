// ==========================================================
// HOME.JS
// Home page: fills the "Popular signage" grid (featured products first). Re-runs when live data arrives.
// ==========================================================

(function () {
    'use strict';
    const host = document.getElementById('featured');
    if (!host) return;

    window.EtchCatalog.subscribe(function (data) {
        const catalog = data.products || [];
        if (!catalog.length) return;
        const featured = catalog.filter(p => p.featured);
        const items = (featured.length >= 3 ? featured : catalog).slice(0, 4);
        host.textContent = '';
        for (const p of items) host.append(window.EtchUI.productCard(p, 'link'));
    });
})();
