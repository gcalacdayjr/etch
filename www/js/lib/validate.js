// ==========================================================
// LIB/VALIDATE.JS
// Checks a quote request before it is sent. Pure functions (window.EtchValidate in the browser, require() in tests).
// The Worker (www/worker/inquiry-api.js) repeats these rules because it must never trust the browser.
// If you change a rule here, change it there too: tools/tests/www.test.mjs runs both on the same cases.
// ==========================================================

(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.EtchValidate = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const OTHER = '__other';
    const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

    function clean(v, max) {
        // remove control characters, trim, and cap the length
        return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
    }

    function isRealDate(s) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
        const d = new Date(s + 'T00:00:00Z');
        return !isNaN(d) && d.toISOString().slice(0, 10) === s;
    }

    // opts.today = 'YYYY-MM-DD' (the visitor's local date)
    function validateInquiry(input, opts) {
        const i = input || {};
        const today = (opts && opts.today) || new Date().toISOString().slice(0, 10);
        const errors = {};
        const out = {};

        out.name = clean(i.name, 80);
        if (out.name.length < 2) errors.name = 'Please enter your name.';

        out.email = clean(i.email, 120);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.email)) errors.email = 'Please enter a valid email address.';

        out.contact = clean(i.contact, 30);
        const digits = out.contact.replace(/\D/g, '');
        if (!/^[0-9+\-()\s]+$/.test(out.contact) || digits.length < 7 || digits.length > 15) errors.contact = 'Please enter a contact number we can call or text.';

        out.referredBy = clean(i.referredBy, 80);
        out.company = clean(i.company, 120);
        out.position = clean(i.position, 80);
        out.address = clean(i.address, 300);

        let product = clean(i.product, 120);
        if (product === OTHER) {
            product = clean(i.productOther, 120);
            if (product.length < 2) errors.productOther = 'Please tell us what you need.';
        } else if (!product) errors.product = 'Please choose a product.';
        out.product = product;

        let material = clean(i.material, 60);
        if (material === OTHER) {
            material = clean(i.materialOther, 60);
            if (material.length < 2) errors.materialOther = 'Please tell us the material you have in mind.';
        } else if (!material) errors.material = 'Please choose a material.';
        out.material = material;

        const qty = Number(i.quantity);
        if (!Number.isInteger(qty) || qty < 1 || qty > 100000) errors.quantity = 'Please enter a quantity of 1 or more.';
        out.quantity = qty;

        out.deliveryDate = clean(i.deliveryDate, 10);
        if (out.deliveryDate) {
            const limit = new Date(today + 'T00:00:00Z'); limit.setUTCFullYear(limit.getUTCFullYear() + 3);
            if (!isRealDate(out.deliveryDate)) errors.deliveryDate = 'Please pick a valid date.';
            else if (out.deliveryDate < today) errors.deliveryDate = 'The date cannot be in the past.';
            else if (out.deliveryDate > limit.toISOString().slice(0, 10)) errors.deliveryDate = 'Please pick a nearer date.';
        }

        out.notes = clean(i.notes, 2000);
        if (i.consent !== true) errors.consent = 'Please tick the box so we can contact you about this request.';

        return { ok: Object.keys(errors).length === 0, errors, clean: out };
    }

    // Image rule: png, jpeg or webp, up to 5 MB. `file` only needs { type, size }.
    function validateImage(file) {
        if (!file) return null;
        if (!/^image\/(png|jpe?g|webp)$/i.test(file.type || '')) return 'Please choose a PNG, JPG or WebP picture.';
        if (file.size > MAX_IMAGE_BYTES) return 'This picture is too large. The limit is 5 MB.';
        return null;
    }

    return { validateInquiry, validateImage, OTHER, MAX_IMAGE_BYTES };
});
