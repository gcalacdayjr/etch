// ==========================================================
// WEBSITE.JS
// Domain: Superuser "Website" manager: the product list (order, show/hide, featured), the two home photos and the
// contact details shown on www. Product editor: website-product.js. Markup: js/modals/website.js.
// Worker actions (Superuser only): listSiteProducts, reorderSiteProducts, getSiteSettings, saveSiteSettings, uploadSiteMedia.
// ==========================================================

const WebsiteManager = {
    state: { products: [], settings: {}, tab: 'products', editing: null, busy: false },
    TYPE_LABEL: { letters: 'Letters and logos', marker: 'Markers and plaques', signboard: 'Signboards', sticker: 'Stickers' },
    PHOTO_SLOTS: { hero: { key: 'hero_image_url', img: 'webHeroImg', empty: 'webHeroEmpty', file: 'webHeroFile', max: 1600, name: 'Main photo' },
                   about: { key: 'about_image_url', img: 'webAboutImg', empty: 'webAboutEmpty', file: 'webAboutFile', max: 1400, name: 'About photo' } },
    CONTACT_FIELDS: { contact_phone: 'webPhone', contact_email: 'webEmail', contact_messenger: 'webMessenger', contact_facebook: 'webFacebook' },

    $(id) { return document.getElementById(id); },
    isHttps(u) { return typeof u === 'string' && /^https:\/\//i.test(u); },

    async open() {
        if (typeof sessionRole === 'undefined' || sessionRole !== 'Superuser') { toast('Only a Superuser can manage the website.', 'error'); return; }
        openFSModal('websiteModal');
        this.switchTab('products');
        await Promise.all([this.loadProducts(), this.loadSettings()]);
    },

    switchTab(tab) {
        this.state.tab = tab;
        document.querySelectorAll('#websiteModal .web-tab').forEach(b => {
            const on = b.dataset.tab === tab;
            b.className = 'web-tab flex-1 py-2.5 text-xs font-bold rounded-lg transition ' + (on ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:bg-white/60');
            b.setAttribute('aria-pressed', String(on));
        });
        this.$('webPanelProducts').classList.toggle('hidden', tab !== 'products');
        this.$('webPanelContent').classList.toggle('hidden', tab !== 'content');
    },

    // ---------- products ----------
    async loadProducts() {
        const list = this.$('webProductList');
        list.innerHTML = '<div class="skeleton h-16 w-full rounded-xl"></div><div class="skeleton h-16 w-full rounded-xl"></div>';
        const res = await apiCall('listSiteProducts', {});
        if (!res || !res.success) {
            list.innerHTML = `<div class="text-center py-8"><p class="text-gray-700 font-bold mb-1">Could not load products</p><p class="text-sm text-gray-500 mb-3">${escapeHtml((res && res.message) || 'Check your connection.')}</p><button type="button" onclick="WebsiteManager.loadProducts()" class="px-4 rounded-lg border border-indigo-200 text-indigo-700 bg-indigo-50 font-bold text-sm" style="min-height: 44px;">Try again</button></div>`;
            return;
        }
        this.state.products = res.data.products || [];
        this.renderProducts();
    },

    renderProducts() {
        const list = this.$('webProductList'), items = this.state.products;
        if (!items.length) { list.innerHTML = '<div class="text-center py-8"><p class="text-gray-700 font-bold mb-1">No products yet</p><p class="text-sm text-gray-500">Tap Add product to create the first one.</p></div>'; return; }
        list.innerHTML = items.map((p, i) => {
            const thumb = this.isHttps(p.image_url)
                ? `<img src="${escapeHtml(formatImageUrl(p.image_url))}" alt="" class="w-12 h-12 rounded-lg object-cover bg-gray-100 shrink-0">`
                : `<span class="w-12 h-12 rounded-lg bg-indigo-100 text-indigo-600 font-black flex items-center justify-center shrink-0" aria-hidden="true">${escapeHtml((p.name || '?').charAt(0).toUpperCase())}</span>`;
            const badges = (p.published ? '' : '<span class="status-badge status-Spam" style="width:auto">Hidden</span>') + (p.featured ? '<span class="status-badge status-Quoted" style="width:auto">Featured</span>' : '');
            return `<div class="web-row bg-white rounded-xl border border-gray-200 shadow-sm p-2 flex items-center gap-1 ${p.published ? '' : 'opacity-70'}" data-id="${escapeHtml(p.id)}">
                <button type="button" data-act="edit" class="flex-1 min-w-0 flex items-center gap-3 text-left rounded-lg" style="min-height: 48px;">
                    ${thumb}
                    <span class="min-w-0">
                        <span class="block font-bold text-gray-900 truncate">${escapeHtml(p.name)}</span>
                        <span class="block text-xs text-gray-500 truncate">${escapeHtml(this.TYPE_LABEL[p.type] || p.type)} &middot; ${escapeHtml((p.materials || []).join(', '))}</span>
                        <span class="flex gap-1 mt-0.5">${badges}</span>
                    </span>
                </button>
                <button type="button" data-act="up" class="p-2 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30" aria-label="Move ${escapeHtml(p.name)} up" title="Move up" ${i === 0 ? 'disabled' : ''}><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 15l7-7 7 7"></path></svg></button>
                <button type="button" data-act="down" class="p-2 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30" aria-label="Move ${escapeHtml(p.name)} down" title="Move down" ${i === items.length - 1 ? 'disabled' : ''}><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg></button>
            </div>`;
        }).join('');
    },

    async move(id, dir) {
        const items = this.state.products, i = items.findIndex(p => p.id === id), j = i + dir;
        if (i < 0 || j < 0 || j >= items.length) return;
        [items[i], items[j]] = [items[j], items[i]];
        this.renderProducts();
        const res = await apiCall('reorderSiteProducts', { ids: items.map(p => p.id) });
        if (!res.success) { toast(res.message || 'Could not save the new order.', 'error'); this.loadProducts(); }
    },

    // ---------- photos and contact ----------
    async loadSettings() {
        const res = await apiCall('getSiteSettings', {});
        if (!res || !res.success) { toast((res && res.message) || 'Could not load the website settings.', 'error'); return; }
        this.state.settings = res.data.settings || {};
        this.renderSettings();
    },

    renderSettings() {
        const s = this.state.settings;
        for (const slot of Object.values(this.PHOTO_SLOTS)) {
            const url = s[slot.key], img = this.$(slot.img), empty = this.$(slot.empty);
            if (this.isHttps(url)) { img.src = formatImageUrl(url); img.classList.remove('hidden'); empty.classList.add('hidden'); }
            else { img.removeAttribute('src'); img.classList.add('hidden'); empty.classList.remove('hidden'); }
        }
        for (const [key, id] of Object.entries(this.CONTACT_FIELDS)) this.$(id).value = s[key] || '';
    },

    showFieldErrors(prefix, errors) {
        document.querySelectorAll(`[id^="${prefix}"]`).forEach(p => { p.hidden = true; p.textContent = ''; });
        let first = null;
        for (const [field, msg] of Object.entries(errors || {})) {
            const p = this.$(prefix + field);
            if (p) { p.textContent = msg; p.hidden = false; first = first || p; }
        }
        if (first && first.scrollIntoView) first.scrollIntoView({ block: 'center' });
    },

    async saveContact() {
        const values = {};
        for (const [key, id] of Object.entries(this.CONTACT_FIELDS)) values[key] = this.$(id).value.trim();
        this.showFieldErrors('web-err-', {});
        const res = await apiCall('saveSiteSettings', { values });
        if (res.success) { Object.assign(this.state.settings, values); toast('Contact details saved.', 'success'); }
        else if (res.errors) { this.showFieldErrors('web-err-', res.errors); toast(res.message || 'Please fix the highlighted fields.', 'error'); }
        else toast(res.message || 'Could not save.', 'error');
    },

    // Shrinks a picture in the browser (long side at most maxPx, JPEG) so uploads are small and fast
    shrinkImage(file, maxPx) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file), img = new Image();
            img.onload = () => {
                const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
                const c = document.createElement('canvas');
                c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
                ctx.drawImage(img, 0, 0, c.width, c.height);
                URL.revokeObjectURL(url);
                resolve(c.toDataURL('image/jpeg', 0.82));
            };
            img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
            img.src = url;
        });
    },

    // Checks a chosen file, shrinks it and uploads it; resolves to the picture link (or null after showing why not)
    async uploadPicture(file, kind, maxPx) {
        if (!file) return null;
        if (!/^image\/(png|jpe?g|webp)$/i.test(file.type || '')) { toast('Please choose a PNG, JPG or WebP picture.', 'error'); return null; }
        if (file.size > 15 * 1024 * 1024) { toast('That picture is too large (15 MB limit).', 'error'); return null; }
        showLoading('Uploading picture...');
        try {
            const image = await this.shrinkImage(file, maxPx);
            const res = await apiCall('uploadSiteMedia', { kind, image });
            if (!res.success) { toast(res.message || 'The upload did not work.', 'error'); return null; }
            return res.data.url;
        } catch (e) {
            toast('We could not read that picture. Please try another one.', 'error');
            return null;
        } finally { hideLoading(); }
    },

    async replacePhoto(slotName, file) {
        const slot = this.PHOTO_SLOTS[slotName];
        const url = await this.uploadPicture(file, 'photo', slot.max);
        if (!url) return;
        const res = await apiCall('saveSiteSettings', { values: { [slot.key]: url } });
        if (res.success) { this.state.settings[slot.key] = url; this.renderSettings(); toast(slot.name + ' replaced.', 'success'); }
        else toast(res.message || 'Could not save the photo.', 'error');
    },

    init() {
        const $ = (id) => this.$(id);
        document.querySelectorAll('#websiteModal .web-tab').forEach(b => b.addEventListener('click', () => this.switchTab(b.dataset.tab)));
        $('webProductList')?.addEventListener('click', (e) => {
            const b = e.target.closest('button[data-act]');
            if (!b) return;
            const id = b.closest('.web-row').dataset.id;
            if (b.dataset.act === 'edit') this.openProduct(id);
            else this.move(id, b.dataset.act === 'up' ? -1 : 1);
        });
        $('webAddProduct')?.addEventListener('click', () => this.openProduct(null));
        $('webSaveContact')?.addEventListener('click', () => this.saveContact());
        for (const name of Object.keys(this.PHOTO_SLOTS)) {
            const slot = this.PHOTO_SLOTS[name];
            const btn = $(name === 'hero' ? 'webHeroBtn' : 'webAboutBtn');
            btn?.addEventListener('click', () => $(slot.file).click());
            $(slot.file)?.addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; await this.replacePhoto(name, f); });
        }
    }
};

WebsiteManager.init();
window.WebsiteManager = WebsiteManager;
