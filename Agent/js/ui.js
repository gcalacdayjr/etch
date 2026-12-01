// ==========================================================
// UI.JS
// Domain: Global UI shell: loading overlay, windows (modals) with Escape + focus, menus, profile page, + sheet.
// Sign-in/session: auth.js. Account settings forms: account.js. Toasts/dialogs: feedback.js.
// ==========================================================

const UIManager = {
    // ==========================================
    // LOADING OVERLAY
    // ==========================================
    showLoading(text) {
        const textEl = document.getElementById('loadingText');
        if (textEl) textEl.innerText = text || "Processing...";
        document.getElementById('loadingOverlay')?.classList.remove('hidden');
    },

    hideLoading() {
        document.getElementById('loadingOverlay')?.classList.add('hidden');
    },

    // ==========================================
    // MODALS
    // ==========================================
    _modalStack: [],
    _modalOpeners: {},

    openFSModal(id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.remove('hidden');
        document.body.style.overflow = 'hidden';

        // Accessibility: announce as a dialog, remember where focus was, move focus into the window
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        const heading = el.querySelector('h1, h2');
        if (heading && !el.hasAttribute('aria-label')) el.setAttribute('aria-label', heading.textContent.trim());
        this._modalOpeners[id] = document.activeElement;
        this._modalStack = this._modalStack.filter(x => x !== id);
        this._modalStack.push(id);
        el.setAttribute('tabindex', '-1');
        try { el.focus({ preventScroll: true }); } catch (e) {} // the window itself, so no keyboard pops up on phones
    },

    // Escape closes the top-most open window by pressing its own close button (so any special close logic still runs).
    _topOpenModalId() {
        for (let i = this._modalStack.length - 1; i >= 0; i--) {
            const el = document.getElementById(this._modalStack[i]);
            if (el && !el.classList.contains('hidden')) return this._modalStack[i];
        }
        return null;
    },

    initKeyboard() {
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape' || e.defaultPrevented) return;
            if (window.Feedback && Feedback.isDialogOpen()) return; // the dialog handles its own Escape
            const id = this._topOpenModalId();
            if (!id) {
                if (this._isFabOpen()) { e.preventDefault(); this._closeFab(); }
                else if (this._isAccountOpen()) { e.preventDefault(); this.closeAllMenus(); }
                return;
            }
            e.preventDefault();
            const closer = document.getElementById(id).querySelector(`[onclick*="closeFSModal('${id}')"]`);
            if (closer) closer.click(); else this.closeFSModal(id);
        });
    },

    closeFSModal(id) {
        document.getElementById(id)?.classList.add('hidden');
        this._modalStack = this._modalStack.filter(x => x !== id);
        const opener = this._modalOpeners[id];
        delete this._modalOpeners[id];
        if (opener && document.contains(opener) && typeof opener.focus === 'function') {
            try { opener.focus({ preventScroll: true }); } catch (e) {}
        }
        // Exclude persistent/layered modals from the "restore scroll" check
        const openModals = document.querySelectorAll(
            '.fixed:not(.hidden):not(#loadingOverlay):not(.z-50):not(#navMenu):not(#accountMenu):not(#bottomNavContainer):not(#ledgerBottomNav):not(#ledgerModal):not(#ledgerBackdrop):not(#recordModal)'
        );
        if (openModals.length <= 1) document.body.style.overflow = '';
    },

    // ==========================================
    // DRAWERS (Menus)
    // ==========================================
    toggleNavMenu() {
        const menu = document.getElementById('navMenu');
        const backdrop = document.getElementById('menuBackdrop');
        if (!menu || !backdrop) return;

        if (menu.classList.contains('-translate-x-full')) {
            this.closeAllMenus();
            menu.classList.remove('-translate-x-full');
            backdrop.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
        } else {
            this.closeAllMenus();
        }
    },

    // The profile is a full-screen page that slides up above the tab bar (not a side drawer).
    _isAccountOpen() {
        const menu = document.getElementById('accountMenu');
        return !!menu && !menu.classList.contains('translate-y-full');
    },

    toggleAccountMenu() {
        const menu = document.getElementById('accountMenu');
        if (!menu) return;

        if (this._isAccountOpen()) {
            this.closeAllMenus();
            return;
        }
        this.closeAllMenus();
        this._refreshAccountDrawer();
        menu.classList.remove('translate-y-full');
        menu.removeAttribute('inert');
        menu.setAttribute('aria-hidden', 'false');
        document.getElementById('bottomNavContainer')?.classList.add('profile-open');
        try { menu.focus({ preventScroll: true }); } catch (e) {}
    },

    _refreshAccountDrawer() {
        document.getElementById('menuName').innerText = sessionDisplayName || sessionName;
        document.getElementById('menuUsername').innerText = '@' + sessionUser;
        document.getElementById('menuEmail').innerText = sessionEmail;
        
        const sigStatus = document.getElementById('menuSigStatus');
        if (sigStatus) {
            sigStatus.innerText = sessionHasSig ? "Active" : "None";
            sigStatus.className = sessionHasSig ? "text-emerald-600" : "text-red-500";
        }

        const avatarSrc = sessionAvatarUrl
            ? formatImageUrl(sessionAvatarUrl)
            : this._generateAvatarUrl(sessionDisplayName || sessionName);
            
        this._setAvatars(avatarSrc);
    },

    // One place that keeps every copy of the user's photo in step (profile page, header, tab bar)
    _setAvatars(src) {
        ['menuAvatar', 'headerAvatar', 'dockAvatar'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.src = src;
        });
    },

    _generateAvatarUrl(name) {
        return 'https://ui-avatars.com/api/?name=' + encodeURIComponent(name) + '&background=4f46e5&color=fff&size=256';
    },

    closeAllMenus() {
        document.getElementById('navMenu')?.classList.add('-translate-x-full');
        const account = document.getElementById('accountMenu');
        if (account) {
            account.classList.add('translate-y-full');
            account.setAttribute('inert', '');
            account.setAttribute('aria-hidden', 'true');
        }
        document.getElementById('bottomNavContainer')?.classList.remove('profile-open');
        document.getElementById('menuBackdrop')?.classList.add('hidden');
        this._closeFab();
        document.body.style.overflow = '';
    },

    // ==========================================
    // FAB
    // ==========================================
    _isFabOpen() {
        const fabMenu = document.getElementById('fabMenu');
        return !!fabMenu && !fabMenu.classList.contains('hidden');
    },

    _closeFab() {
        if (!this._isFabOpen()) return;
        this.toggleFAB();
    },

    // The + button opens an action sheet above the tab bar, with a dimmed screen behind it.
    toggleFAB() {
        const fabMenu = document.getElementById('fabMenu');
        const fabIcon = document.getElementById('fabIcon');
        const fabBtn = document.getElementById('fabBtn');
        const scrim = document.getElementById('fabScrim');
        if (!fabMenu) return;

        fabMenu.classList.toggle('hidden');
        fabMenu.classList.toggle('flex');
        const open = !fabMenu.classList.contains('hidden');
        scrim?.classList.toggle('hidden', !open);
        fabIcon?.classList.toggle('rotate-45', open);
        fabBtn?.setAttribute('aria-expanded', String(open));
    }
};

// ==========================================
// INITIALIZATION & GLOBAL EXPORTS
// ==========================================

UIManager.initKeyboard();

// Expose globally for HTML onclick attributes
window.UIManager = UIManager;
window.showLoading = UIManager.showLoading.bind(UIManager);
window.hideLoading = UIManager.hideLoading.bind(UIManager);
window.openFSModal = UIManager.openFSModal.bind(UIManager);
window.closeFSModal = UIManager.closeFSModal.bind(UIManager);
window.toggleNavMenu = UIManager.toggleNavMenu.bind(UIManager);
window.toggleAccountMenu = UIManager.toggleAccountMenu.bind(UIManager);
window.closeAllMenus = UIManager.closeAllMenus.bind(UIManager);
window.toggleFAB = UIManager.toggleFAB.bind(UIManager);

// Polyfill for old `navTo` function if it exists anywhere in the HTML (e.g. PDF generation modal)
window.navTo = function(section) {
    if (typeof navigateTo === 'function') {
        if (section === 'dashboard') navigateTo('/dashboard');
        else if (section === 'history') navigateTo('/quotations');
    }
};