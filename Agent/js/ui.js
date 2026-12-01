// ==========================================================
// UI.JS
// Domain: Auth, Modals, Drawers & Global UI State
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
    },

    // ==========================================
    // AUTHENTICATION
    // ==========================================
    initAuth() {
        window.addEventListener('load', () => {
            let token = null, savedU = null, savedP = null;
            try {
                token = localStorage.getItem('etch_t');
                savedU = localStorage.getItem('etch_u');
                savedP = localStorage.getItem('etch_p'); // legacy: only present on devices that logged in before sessions existed
            } catch (e) {}

            if (token) {
                this.restoreSession(token);
            } else if (savedU && savedP) {
                // One-time upgrade for an old device: log in with the saved password, which swaps it for a token.
                const uInput = document.getElementById('loginUser');
                if (uInput) uInput.value = savedU;
                this.doLogin(savedU, savedP);
            } else if (savedU) {
                const uInput = document.getElementById('loginUser');
                if (uInput) uInput.value = savedU;
            }
            
            const fcDate = document.getElementById('fcDate');
            if(fcDate) fcDate.value = new Date().toISOString().split('T')[0];
        });

        document.getElementById('loginForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.doLogin(
                document.getElementById('loginUser').value,
                document.getElementById('loginPass').value
            );
        });
    },

    _clearSavedLogin() {
        try {
            localStorage.removeItem('etch_t');
            localStorage.removeItem('etch_p');
        } catch (e) {}
    },

    logout() {
        try {
            localStorage.removeItem('etch_u');
            localStorage.removeItem('etch_p');
            localStorage.removeItem('etch_t');
        } catch (e) {}
        sessionToken = "";
        location.reload();
    },

    async doLogin(user, pass) {
        sessionUser = user;
        sessionPass = pass; // memory only: used for the forced first-time password change
        const feedback = document.getElementById('loginFeedback');
        if (feedback) feedback.innerText = "";
        
        this.showLoading("Authenticating...");
        const res = await apiCall("login", { username: sessionUser, password: sessionPass });
        this.hideLoading();

        if (res.success) {
            sessionToken = res.token || "";
            try {
                localStorage.setItem('etch_u', res.username || sessionUser);
                localStorage.removeItem('etch_p'); // the password is never stored; only the signed token is
                if (res.token) localStorage.setItem('etch_t', res.token);
            } catch (e) {}
            this._applySession(res);
        } else {
            if (feedback) feedback.innerText = res.message;
            this._clearSavedLogin();
        }
    },

    async restoreSession(token) {
        sessionToken = token;
        this.showLoading("Restoring session...");
        const res = await apiCall("getSession", {});
        this.hideLoading();

        if (res.success) {
            sessionToken = res.token || "";
            try { if (res.token) localStorage.setItem('etch_t', res.token); } catch (e) {}
            sessionUser = res.username;
            this._applySession(res);
        } else {
            const feedback = document.getElementById('loginFeedback');
            if (res.authError) {
                this._clearSavedLogin();
                sessionToken = "";
            } else if (feedback) {
                feedback.innerText = "Could not reach the server. Check your connection and reload.";
            }
        }
    },

    _applySession(res) {
            // Populate Globals
            sessionId = res.userId;
            sessionUser = res.username || sessionUser;
            sessionName = res.name;
            sessionDisplayName = res.displayName || res.name;
            sessionEmail = res.email;
            sessionContact = res.contact;
            sessionRole = res.role;
            sessionHasSig = res.hasSignature;
            sessionAvatarUrl = res.avatarUrl || null;
            sessionSignatureUrl = res.signatureUrl || "";

            sessionLogo1 = res.logo1Url || "";
            sessionLogo2 = res.logo2Url || "";
            sessionFallbackThumb = res.fallbackThumbUrl || (typeof sessionFallbackThumb !== 'undefined' ? sessionFallbackThumb : '');

            // Update header avatar immediately
            const avatarSrc = sessionAvatarUrl
                ? formatImageUrl(sessionAvatarUrl)
                : this._generateAvatarUrl(sessionDisplayName);
            
            const dspName = document.getElementById('displayUserName');
            this._setAvatars(avatarSrc);
            if (dspName) dspName.innerText = sessionDisplayName.split(' ')[0];

            if (res.agents && typeof populateAgentDropdowns === 'function') {
                sessionAgents = res.agents;
                populateAgentDropdowns();
            }

            if (res.status === 'FORCE_CHANGE') {
                document.getElementById('loginView')?.classList.add('hidden');
                document.getElementById('changePassView')?.classList.remove('hidden');
            } else {
                this.loadMainApp();
            }
    },

    loadMainApp() {
        document.getElementById('loginView')?.classList.add('hidden');
        document.getElementById('appView')?.classList.remove('hidden');

        // Pre-fill profile form fields
        const mapVals = {
            'updUsername': sessionUser,
            'updDisplayName': sessionDisplayName || sessionName,
            'updEmail': sessionEmail,
            'updContact': sessionContact
        };
        for (const [id, val] of Object.entries(mapVals)) {
            const el = document.getElementById(id);
            if (el) el.value = val;
        }

        // Header logo
        const headerLogo = document.getElementById('headerLogo1');
        if (headerLogo) headerLogo.src = sessionLogo1 ? formatImageUrl(sessionLogo1) : '';

        // Superuser-only sections
        const logoSection = document.getElementById('logoUploadSection');
        if (logoSection) logoSection.classList.toggle('hidden', sessionRole !== 'Superuser');

        const prev1 = document.getElementById('logoPreview1');
        const prev2 = document.getElementById('logoPreview2');
        if (prev1) prev1.src = sessionLogo1 ? formatImageUrl(sessionLogo1) : '';
        if (prev2) prev2.src = sessionLogo2 ? formatImageUrl(sessionLogo2) : '';

        if (typeof navigateTo === 'function') {
            navigateTo('/dashboard', true); 
        }
    },

    // ==========================================
    // ACCOUNT/PROFILE FORM BINDINGS
    // ==========================================
    bindForms() {
        document.getElementById('changePassForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const feedback = document.getElementById('changeFeedback');
            const newU = document.getElementById('newUsername').value;
            const newP = document.getElementById('newPassword').value;
            if (newP !== document.getElementById('confirmPassword').value) {
                if (feedback) feedback.innerText = "Passwords do not match.";
                return;
            }
            if (feedback) feedback.innerText = "";
            this.showLoading("Updating...");
            const res = await apiCall("updateCredentials", {
                oldUser: sessionUser, oldPass: sessionPass, newUser: newU, newPass: newP,
                newEmail: document.getElementById('newEmail').value,
                newContact: document.getElementById('newContact').value
            });
            this.hideLoading();
            if (res.success) { Feedback.notifyAfterReload(res.message, 'success'); this.logout(); }
            else if (feedback) { feedback.innerText = res.message; }
        });

        document.getElementById('uploadSigForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const pass = document.getElementById('sigPass').value;
            const file = document.getElementById('sigFile').files[0];
            this.showLoading("Uploading...");
            const fileData = await compressImageToWebP(file);
            const res = await apiCall("uploadSignature", { pass, image: fileData });
            this.hideLoading();
            if (res.success) {
                sessionHasSig = true;
                toast("Saved!");
                this.closeFSModal('uploadSigModal');
            } else toast("Error: " + res.message);
        });

        // Avatar Preview
        document.getElementById('avatarFile')?.addEventListener('change', function() {
            const file = this.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                document.getElementById('avatarPreviewImg').src = e.target.result;
                document.getElementById('avatarPreviewImg').classList.remove('hidden');
                document.getElementById('avatarPreviewPlaceholder').classList.add('hidden');
            };
            reader.readAsDataURL(file);
        });

        document.getElementById('uploadAvatarForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const pass = document.getElementById('avatarPass').value;
            const file = document.getElementById('avatarFile').files[0];
            if (!file) { toast("Please select an image."); return; }
            this.showLoading("Uploading avatar...");
            const fileData = await compressImageToWebP(file);
            const res = await apiCall("uploadAvatar", { pass, image: fileData });
            this.hideLoading();
            if (res.success) {
                sessionAvatarUrl = res.avatarUrl;
                const newSrc = formatImageUrl(sessionAvatarUrl);
                this._setAvatars(newSrc);
                toast("Avatar updated!");
                this.closeFSModal('uploadAvatarModal');
            } else toast("Error: " + res.message);
        });

        document.getElementById('updateProfileForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            this.showLoading("Updating Details...");
            const res = await apiCall("updateProfileDetails", {
                userId: sessionId, pass: document.getElementById('updPassConfirm').value,
                newUsername: document.getElementById('updUsername').value.trim(),
                newDisplayName: document.getElementById('updDisplayName').value.trim(),
                newEmail: document.getElementById('updEmail').value.trim(),
                newContact: document.getElementById('updContact').value.trim()
            });
            this.hideLoading();
            if (res.success) {
                sessionUser = res.newUsername;
                sessionDisplayName = res.displayName;
                sessionEmail = res.email;
                sessionContact = res.contact;
                localStorage.setItem('etch_u', sessionUser);
                
                document.getElementById('displayUserName').innerText = sessionDisplayName.split(' ')[0];
                this._refreshAccountDrawer();
                toast("Profile updated!");
                this.closeFSModal('updateProfileModal');
            } else toast(res.message, 'error');
        });

        document.getElementById('updatePasswordForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            this.showLoading("Updating Security...");
            const res = await apiCall("updateAccountPassword", {
                user: sessionUser,
                oldPass: document.getElementById('updOldPass').value,
                newPass: document.getElementById('updNewPass').value
            });
            this.hideLoading();
            if (res.success) {
                sessionPass = document.getElementById('updNewPass').value; // memory only
                toast("Changed!");
                this.closeFSModal('updatePasswordModal');
            } else toast(res.message, 'error');
        });
        
        // Logo Uploads
        document.getElementById('uploadLogo1Form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const file = document.getElementById('logo1File').files[0];
            if (!file) return;
            this.showLoading("Uploading Logo 1...");
            const fileData = await compressImageToWebP(file);
            const res = await apiCall("uploadLogo", { key: 'logo1_url', image: fileData });
            this.hideLoading();
            if (res.success) {
                sessionLogo1 = res.fileUrl;
                const prev1 = document.getElementById('logoPreview1');
                if (prev1) prev1.src = formatImageUrl(sessionLogo1);
                const headerLogo = document.getElementById('headerLogo1');
                if (headerLogo) headerLogo.src = formatImageUrl(sessionLogo1);
                toast("Logo 1 updated!");
                this.closeFSModal('uploadLogosModal');
            } else toast("Error: " + res.message);
        });

        document.getElementById('uploadLogo2Form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const file = document.getElementById('logo2File').files[0];
            if (!file) return;
            this.showLoading("Uploading Logo 2...");
            const fileData = await compressImageToWebP(file);
            const res = await apiCall("uploadLogo", { key: 'logo2_url', image: fileData });
            this.hideLoading();
            if (res.success) {
                sessionLogo2 = res.fileUrl;
                const prev2 = document.getElementById('logoPreview2');
                if (prev2) prev2.src = formatImageUrl(sessionLogo2);
                toast("Logo 2 updated!");
                this.closeFSModal('uploadLogosModal');
            } else toast("Error: " + res.message);
        });
    }
};

// ==========================================
// INITIALIZATION & GLOBAL EXPORTS
// ==========================================

UIManager.initAuth();
UIManager.bindForms();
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
window.logout = UIManager.logout.bind(UIManager);

// Polyfill for old `navTo` function if it exists anywhere in the HTML (e.g. PDF generation modal)
window.navTo = function(section) {
    if (typeof navigateTo === 'function') {
        if (section === 'dashboard') navigateTo('/dashboard');
        else if (section === 'history') navigateTo('/quotations');
    }
};