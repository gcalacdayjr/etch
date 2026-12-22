// ==========================================================
// WEBSITE-PRODUCT.JS
// Domain: the full-screen product editor (create, edit, picture, show/hide, feature, delete).
// Adds methods to WebsiteManager (website.js, loaded first). Markup: js/modals/website.js.
// Worker actions (Superuser only): saveSiteProduct, deleteSiteProduct, uploadSiteMedia.
// ==========================================================

Object.assign(window.WebsiteManager, {
    splitList(text, pattern) { return String(text || '').split(pattern).map(t => t.trim()).filter(Boolean); },

    openProduct(id) {
        const p = id ? this.state.products.find(x => x.id === id) : null;
        const $ = (i) => this.$(i);
        this.state.editing = p ? { ...p } : { id: null, image_url: '' };
        const e = this.state.editing;
        $('webpTitle').textContent = p ? 'Edit product' : 'New product';
        $('webpName').value = p ? p.name : '';
        $('webpType').value = p ? p.type : 'letters';
        $('webpMaterials').value = p ? p.materials.join(', ') : '';
        $('webpSummary').value = p ? p.summary : '';
        $('webpDescription').value = p ? p.description : '';
        $('webpSizes').value = p ? p.sizes : '';
        $('webpDetails').value = p ? p.details.join('\n') : '';
        $('webpKeywords').value = p ? p.keywords.join(', ') : '';
        $('webpPublished').checked = p ? p.published : true;
        $('webpFeatured').checked = p ? p.featured : false;
        $('webpDelete').classList.toggle('hidden', !p);
        const slug = $('webpSlug');
        slug.classList.toggle('hidden', !p);
        slug.textContent = p ? 'Link on the website: products#' + p.slug + ' (this never changes, so shared links keep working)' : '';
        this.showFieldErrors('webp-err-', {});
        this.renderProductPicture();
        $('webpSave').disabled = false;
        openFSModal('websiteProductModal');
    },

    renderProductPicture() {
        const url = this.state.editing.image_url, img = this.$('webpImg');
        const has = this.isHttps(url);
        if (has) img.src = formatImageUrl(url); else img.removeAttribute('src');
        img.classList.toggle('hidden', !has);
        this.$('webpImgEmpty').classList.toggle('hidden', has);
        this.$('webpPicRemove').classList.toggle('hidden', !has);
        this.$('webpPicBtn').textContent = has ? 'Replace picture' : 'Choose picture';
    },

    collectProduct() {
        const v = (id) => this.$(id).value;
        return {
            id: this.state.editing.id || undefined,
            name: v('webpName'), type: v('webpType'),
            materials: this.splitList(v('webpMaterials'), /,|\n/), summary: v('webpSummary'), description: v('webpDescription'), sizes: v('webpSizes'),
            details: this.splitList(v('webpDetails'), /\r?\n/), keywords: this.splitList(v('webpKeywords'), /,|\n/),
            featured: this.$('webpFeatured').checked, published: this.$('webpPublished').checked, imageUrl: this.state.editing.image_url || ''
        };
    },

    // The same rules as the Worker, so mistakes are caught before sending (the Worker still checks everything)
    validateProduct(p) {
        const errors = {};
        if (p.name.trim().length < 2) errors.name = 'Please enter a product name.';
        if (!p.materials.length || p.materials.some(m => m.length < 2)) errors.materials = 'Add at least one material (2 letters or more each).';
        if (p.summary.trim().length < 5) errors.summary = 'Write a short summary (shown on the product card).';
        return errors;
    },

    async saveProduct() {
        const payload = this.collectProduct();
        const errors = this.validateProduct(payload);
        this.showFieldErrors('webp-err-', errors);
        if (Object.keys(errors).length) { this.$('webp' + Object.keys(errors)[0].charAt(0).toUpperCase() + Object.keys(errors)[0].slice(1))?.focus(); return; }
        const btn = this.$('webpSave');
        btn.disabled = true;
        const res = await apiCall('saveSiteProduct', payload);
        btn.disabled = false;
        if (res.success) {
            const saved = res.data.product, i = this.state.products.findIndex(p => p.id === saved.id);
            if (i > -1) this.state.products[i] = saved; else this.state.products.push(saved);
            this.renderProducts();
            toast('Product saved.', 'success');
            closeFSModal('websiteProductModal');
        } else if (res.errors) {
            this.showFieldErrors('webp-err-', res.errors);
            toast(res.message || 'Please fix the highlighted fields.', 'error');
        } else toast(res.message || 'Could not save the product.', 'error');
    },

    async deleteProduct() {
        const e = this.state.editing;
        if (!e || !e.id) return;
        const sure = await confirmAction({ title: 'Delete product', message: `Delete "${e.name}" from the website? This cannot be undone. To keep it but hide it, turn off "Show on the website" instead.`, confirmText: 'Delete', danger: true });
        if (!sure) return;
        const res = await apiCall('deleteSiteProduct', { id: e.id });
        if (res.success) {
            this.state.products = this.state.products.filter(p => p.id !== e.id);
            this.renderProducts();
            toast('Product deleted.', 'success');
            closeFSModal('websiteProductModal');
        } else toast(res.message || 'Could not delete it.', 'error');
    },

    async chooseProductPicture(file) {
        const url = await this.uploadPicture(file, 'product', 1200);
        if (!url) return;
        this.state.editing.image_url = url; // saved with the product when Save is tapped
        this.renderProductPicture();
        toast('Picture added. Tap Save product to keep it.', 'info');
    },

    initProduct() {
        const $ = (id) => this.$(id);
        $('webpSave')?.addEventListener('click', () => this.saveProduct());
        $('webpDelete')?.addEventListener('click', () => this.deleteProduct());
        $('webpPicBtn')?.addEventListener('click', () => $('webpFile').click());
        $('webpFile')?.addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; await this.chooseProductPicture(f); });
        $('webpPicRemove')?.addEventListener('click', () => { this.state.editing.image_url = ''; this.renderProductPicture(); });
        $('webpForm')?.addEventListener('submit', (e) => { e.preventDefault(); this.saveProduct(); });
    }
});

window.WebsiteManager.initProduct();
