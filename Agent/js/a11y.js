// ==========================================================
// A11Y.JS
// Domain: accessibility + touch-target helpers applied to the whole page
//  - icon-only buttons get an aria-label (from title, or "Close") and a 44px touch area
//  - decorative SVG icons are hidden from screen readers
// Runs once at start and again whenever the page adds new elements (lists re-render often).
// ==========================================================

const A11y = {
    _scheduled: false,

    enhance(root) {
        const scope = root || document;
        scope.querySelectorAll('svg:not([aria-hidden])').forEach(s => s.setAttribute('aria-hidden', 'true'));

        scope.querySelectorAll('button, [role="button"]').forEach(btn => {
            if ((btn.textContent || '').trim().length > 0) return; // has visible text
            if (!btn.hasAttribute('aria-label')) {
                const onclick = btn.getAttribute('onclick') || '';
                const label = btn.getAttribute('title')
                    || (/closeFSModal|_closeRecordModal|closeLedgerModal|closeAllMenus|toggleAccountMenu/.test(onclick) ? 'Close' : '');
                if (label) btn.setAttribute('aria-label', label);
            }
            btn.classList.add('tap-expand'); // grows the tappable area to ~44px without changing the layout
        });
    },

    _schedule() {
        if (this._scheduled) return;
        this._scheduled = true;
        requestAnimationFrame(() => { this._scheduled = false; this.enhance(); });
    },

    init() {
        this.enhance();
        if (typeof MutationObserver !== 'undefined') {
            new MutationObserver(() => this._schedule()).observe(document.body, { childList: true, subtree: true });
        }
    }
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => A11y.init());
else A11y.init();
window.A11y = A11y;
