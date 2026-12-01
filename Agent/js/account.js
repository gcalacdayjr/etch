// ==========================================================
// ACCOUNT.JS
// Domain: account settings forms: first-time setup, signature, profile photo, profile details, password, company logos.
// Markup: js/modals/account.js. Worker actions: updateCredentials, uploadSignature, uploadAvatar,
// updateProfileDetails, updateAccountPassword, uploadLogo.
// ==========================================================

const AccountForms = {
    bind() {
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
            UIManager.showLoading("Updating...");
            const res = await apiCall("updateCredentials", {
                oldUser: sessionUser, oldPass: sessionPass, newUser: newU, newPass: newP,
                newEmail: document.getElementById('newEmail').value,
                newContact: document.getElementById('newContact').value
            });
            UIManager.hideLoading();
            if (res.success) { Feedback.notifyAfterReload(res.message, 'success'); AuthManager.logout(); }
            else if (feedback) { feedback.innerText = res.message; }
        });

        document.getElementById('uploadSigForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const pass = document.getElementById('sigPass').value;
            const file = document.getElementById('sigFile').files[0];
            UIManager.showLoading("Uploading...");
            const fileData = await compressImageToWebP(file);
            const res = await apiCall("uploadSignature", { pass, image: fileData });
            UIManager.hideLoading();
            if (res.success) {
                sessionHasSig = true;
                toast("Saved!");
                UIManager.closeFSModal('uploadSigModal');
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
            UIManager.showLoading("Uploading avatar...");
            const fileData = await compressImageToWebP(file);
            const res = await apiCall("uploadAvatar", { pass, image: fileData });
            UIManager.hideLoading();
            if (res.success) {
                sessionAvatarUrl = res.avatarUrl;
                const newSrc = formatImageUrl(sessionAvatarUrl);
                UIManager._setAvatars(newSrc);
                toast("Avatar updated!");
                UIManager.closeFSModal('uploadAvatarModal');
            } else toast("Error: " + res.message);
        });

        document.getElementById('updateProfileForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            UIManager.showLoading("Updating Details...");
            const res = await apiCall("updateProfileDetails", {
                userId: sessionId, pass: document.getElementById('updPassConfirm').value,
                newUsername: document.getElementById('updUsername').value.trim(),
                newDisplayName: document.getElementById('updDisplayName').value.trim(),
                newEmail: document.getElementById('updEmail').value.trim(),
                newContact: document.getElementById('updContact').value.trim()
            });
            UIManager.hideLoading();
            if (res.success) {
                sessionUser = res.newUsername;
                sessionDisplayName = res.displayName;
                sessionEmail = res.email;
                sessionContact = res.contact;
                localStorage.setItem('etch_u', sessionUser);
                
                document.getElementById('displayUserName').innerText = sessionDisplayName.split(' ')[0];
                UIManager._refreshAccountDrawer();
                toast("Profile updated!");
                UIManager.closeFSModal('updateProfileModal');
            } else toast(res.message, 'error');
        });

        document.getElementById('updatePasswordForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            UIManager.showLoading("Updating Security...");
            const res = await apiCall("updateAccountPassword", {
                user: sessionUser,
                oldPass: document.getElementById('updOldPass').value,
                newPass: document.getElementById('updNewPass').value
            });
            UIManager.hideLoading();
            if (res.success) {
                sessionPass = document.getElementById('updNewPass').value; // memory only
                toast("Changed!");
                UIManager.closeFSModal('updatePasswordModal');
            } else toast(res.message, 'error');
        });
        
        // Logo Uploads
        document.getElementById('uploadLogo1Form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const file = document.getElementById('logo1File').files[0];
            if (!file) return;
            UIManager.showLoading("Uploading Logo 1...");
            const fileData = await compressImageToWebP(file);
            const res = await apiCall("uploadLogo", { key: 'logo1_url', image: fileData });
            UIManager.hideLoading();
            if (res.success) {
                sessionLogo1 = res.fileUrl;
                const prev1 = document.getElementById('logoPreview1');
                if (prev1) prev1.src = formatImageUrl(sessionLogo1);
                const headerLogo = document.getElementById('headerLogo1');
                if (headerLogo) headerLogo.src = formatImageUrl(sessionLogo1);
                toast("Logo 1 updated!");
                UIManager.closeFSModal('uploadLogosModal');
            } else toast("Error: " + res.message);
        });

        document.getElementById('uploadLogo2Form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const file = document.getElementById('logo2File').files[0];
            if (!file) return;
            UIManager.showLoading("Uploading Logo 2...");
            const fileData = await compressImageToWebP(file);
            const res = await apiCall("uploadLogo", { key: 'logo2_url', image: fileData });
            UIManager.hideLoading();
            if (res.success) {
                sessionLogo2 = res.fileUrl;
                const prev2 = document.getElementById('logoPreview2');
                if (prev2) prev2.src = formatImageUrl(sessionLogo2);
                toast("Logo 2 updated!");
                UIManager.closeFSModal('uploadLogosModal');
            } else toast("Error: " + res.message);
        });
    }
};

AccountForms.bind();
window.AccountForms = AccountForms;
