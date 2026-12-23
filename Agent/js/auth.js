// ==========================================================
// AUTH.JS
// Domain: sign-in, session restore (signed token), forced first-time password change, logout, loading the app.
// Worker actions: login, getSession, updateCredentials. UI helpers come from ui.js (UIManager).
// ==========================================================

const AuthManager = {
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
        
        UIManager.showLoading("Authenticating...");
        const res = await apiCall("login", { username: sessionUser, password: sessionPass });
        UIManager.hideLoading();

        if (res.success) {
            sessionToken = res.token || "";
            try {
                localStorage.setItem('etch_u', res.username || sessionUser);
                localStorage.removeItem('etch_p'); // the password is never stored; only the signed token is
                if (res.token) localStorage.setItem('etch_t', res.token);
            } catch (e) {}
            this._applySession(res);
            if (!res.token && res.status !== 'FORCE_CHANGE') {
                // The server accepted the login but sent no session token: it is an OLDER version of the portal API,
                // so nothing can be saved and a refresh would return to the sign-in page.
                console.warn('Login succeeded without a session token: the portal Worker is out of date.');
                toast("This device will not stay signed in after a refresh: the portal server (agent-api) is an older version. Ask the administrator to deploy the latest Agent/worker/URL_API.js.", 'error', 20000);
            }
        } else {
            if (feedback) feedback.innerText = res.message;
            this._clearSavedLogin();
        }
    },

    async restoreSession(token) {
        sessionToken = token;
        UIManager.showLoading("Restoring session...");
        const res = await apiCall("getSession", {});
        UIManager.hideLoading();

        if (res.success) {
            sessionToken = res.token || "";
            try { if (res.token) localStorage.setItem('etch_t', res.token); } catch (e) {}
            sessionUser = res.username;
            this._applySession(res);
        } else {
            const feedback = document.getElementById('loginFeedback');
            const uInput = document.getElementById('loginUser');
            try { const u = localStorage.getItem('etch_u'); if (u && uInput) uInput.value = u; } catch (e) {}
            if (res.authError) {
                // The server did not accept the saved sign-in (expired, or the server's session secret changed).
                this._clearSavedLogin();
                sessionToken = "";
                if (feedback) feedback.textContent = "Please sign in again. Your saved sign-in has expired or was not accepted.";
                console.warn('Saved session not accepted:', res.message);
            } else if (feedback) {
                // A network or server problem: the saved sign-in is kept, so Try again can pick up where you were.
                const why = String((res && res.message) || '').slice(0, 120);
                feedback.textContent = "Could not reach the server" + (why ? " (" + why + ")" : "") + ". You are still signed in on this device. ";
                const retry = document.createElement('button');
                retry.type = 'button'; retry.id = 'restoreRetry'; retry.textContent = 'Try again';
                retry.className = 'underline font-bold text-indigo-600';
                retry.addEventListener('click', () => { feedback.textContent = ''; this.restoreSession(token); });
                feedback.appendChild(retry);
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
                : UIManager._generateAvatarUrl(sessionDisplayName);
            
            const dspName = document.getElementById('displayUserName');
            UIManager._setAvatars(avatarSrc);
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
        document.getElementById('websiteRow')?.classList.toggle('hidden', sessionRole !== 'Superuser'); // the Website manager is for Superusers only

        const prev1 = document.getElementById('logoPreview1');
        const prev2 = document.getElementById('logoPreview2');
        if (prev1) prev1.src = sessionLogo1 ? formatImageUrl(sessionLogo1) : '';
        if (prev2) prev2.src = sessionLogo2 ? formatImageUrl(sessionLogo2) : '';

        if (typeof navigateTo === 'function') {
            navigateTo('/dashboard', true); 
        }
        if (window.InquiryManager) window.InquiryManager.startPolling(); // the New badge on the Inquiries tab
    }
};

AuthManager.initAuth();
window.AuthManager = AuthManager;
window.logout = AuthManager.logout.bind(AuthManager);
