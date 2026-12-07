// ==========================================================
// QUOTE-PAGE.JS
// Quote request form: fills the product/material lists from the catalog, checks the answers (lib/validate.js),
// shrinks the reference picture, and sends everything to the inquiry Worker (www/worker/inquiry-api.js).
// ==========================================================

(function () {
    'use strict';
    const { el } = window.EtchUI;
    const V = window.EtchValidate;
    const SITE = window.ETCH_SITE || {};
    const catalog = window.ETCH_CATALOG || [];
    const $ = (id) => document.getElementById(id);
    const form = $('quote-form');
    const state = { image: '', turnstileWidget: null };

    function localToday() {
        const d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    // ---------- lists (built-in first, live when it arrives) ----------
    function fillSelect(sel, items, placeholder) {
        const keep = sel.value;
        sel.textContent = '';
        sel.append(el('option', { value: '' }, placeholder));
        for (const [value, label] of items) sel.append(el('option', { value }, label));
        sel.append(el('option', { value: V.OTHER }, 'Something else / not listed'));
        if ([...sel.options].some(o => o.value === keep)) sel.value = keep;
    }

    function toggleOther() {
        $('productOther-wrap').hidden = $('product').value !== V.OTHER;
        $('materialOther-wrap').hidden = $('material').value !== V.OTHER;
    }

    // "Referred by": the names of active agents as a list. Without a list (offline, or nobody set up) it stays a text box.
    function setReferrers(names) {
        if (!names.length) return;
        let field = $('referredBy');
        const typed = field.tagName === 'SELECT' ? field.value : field.value.trim();
        if (field.tagName !== 'SELECT') {
            const sel = el('select', { id: 'referredBy', name: 'referredBy' });
            field.replaceWith(sel);
            field = sel;
        }
        field.textContent = '';
        field.append(el('option', { value: '' }, 'Nobody / not sure'));
        for (const n of names) field.append(el('option', { value: n }, n));
        const match = [...field.options].find(o => o.value.toLowerCase() === typed.toLowerCase());
        if (match) field.value = match.value;
        const help = $('referredBy-help');
        if (help) help.hidden = false;
    }

    const q = new URLSearchParams(location.search);
    let prefilled = false;
    window.EtchCatalog.subscribe(function (data) {
        const catalog = data.products || [];
        const materials = [];
        catalog.forEach(p => (p.materials || []).forEach(m => { if (!materials.includes(m)) materials.push(m); }));
        fillSelect($('product'), catalog.map(p => [p.name, p.name]), 'Choose a product');
        fillSelect($('material'), materials.map(m => [m, m]), 'Choose a material');

        if (!prefilled) { // a link from a product ("Get a quote"): choose that product once it is known
            const wanted = catalog.find(p => p.slug === q.get('product'));
            if (wanted) {
                $('product').value = wanted.name;
                if ((wanted.materials || []).length === 1) $('material').value = wanted.materials[0];
            }
            if (materials.includes(q.get('material'))) $('material').value = q.get('material');
            if (wanted || data.source === 'live') prefilled = true;
        }
        setReferrers(data.referrers || []);
        toggleOther();
    });
    $('product').addEventListener('change', toggleOther);
    $('material').addEventListener('change', toggleOther);
    $('deliveryDate').min = localToday();

    // ---------- errors ----------
    const FIELDS = ['name', 'email', 'contact', 'referredBy', 'product', 'productOther', 'material', 'materialOther', 'quantity', 'deliveryDate', 'consent', 'image'];
    function clearErrors() {
        for (const f of FIELDS) {
            const p = $('err-' + f), i = $(f);
            if (p) { p.hidden = true; p.textContent = ''; }
            if (i) { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }
        }
        $('form-banner').hidden = true;
    }
    function showErrors(errors) {
        let first = null;
        for (const [f, msg] of Object.entries(errors)) {
            const p = $('err-' + f), i = $(f);
            if (p) { p.textContent = msg; p.hidden = false; }
            if (i) { i.setAttribute('aria-invalid', 'true'); if (p) i.setAttribute('aria-describedby', 'err-' + f); first = first || i; }
        }
        if (first) first.focus();
    }
    function banner(msg) { const b = $('form-banner'); b.textContent = msg; b.hidden = false; if (b.scrollIntoView) b.scrollIntoView({ block: 'center' }); }

    // ---------- picture: check, shrink, preview ----------
    function shrink(file) {
        return new Promise((resolve, reject) => {
            const url = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                const max = 1600, scale = Math.min(1, max / Math.max(img.width, img.height));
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
    }
    function removeImage() { state.image = ''; $('image').value = ''; $('preview').hidden = true; $('preview-img').removeAttribute('src'); }
    $('preview-remove').addEventListener('click', removeImage);
    $('image').addEventListener('change', async () => {
        const file = $('image').files[0];
        $('err-image').hidden = true;
        if (!file) { removeImage(); return; }
        const problem = V.validateImage(file);
        if (problem) { removeImage(); $('err-image').textContent = problem; $('err-image').hidden = false; return; }
        try {
            state.image = await shrink(file);
            $('preview-img').src = state.image;
            $('preview').hidden = false;
        } catch (e) {
            removeImage();
            $('err-image').textContent = 'We could not read that picture. Please try another one.';
            $('err-image').hidden = false;
        }
    });

    // ---------- spam check (free Cloudflare Turnstile) ----------
    if (SITE.turnstileSiteKey) {
        window.onTurnstileLoad = () => {
            $('turnstile').hidden = false;
            state.turnstileWidget = window.turnstile.render('#turnstile', { sitekey: SITE.turnstileSiteKey });
        };
        const s = el('script', { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad', async: true, defer: true });
        document.head.append(s);
    }

    // ---------- send ----------
    function values() {
        const g = (id) => $(id).value;
        return {
            name: g('name'), email: g('email'), contact: g('contact'), referredBy: g('referredBy'), company: g('company'), position: g('position'),
            address: g('address'), product: g('product'), productOther: g('productOther'), material: g('material'), materialOther: g('materialOther'),
            quantity: g('quantity'), deliveryDate: g('deliveryDate'), notes: g('notes'), consent: $('consent').checked
        };
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearErrors();
        const result = V.validateInquiry(values(), { today: localToday() });
        if (!result.ok) { showErrors(result.errors); return; }
        if (!SITE.inquiryUrl) { banner('Online requests are not switched on yet. Please contact us directly. Sorry for the trouble.'); return; }

        const token = state.turnstileWidget !== null && window.turnstile ? window.turnstile.getResponse(state.turnstileWidget) : '';
        if (SITE.turnstileSiteKey && !token) { banner('Please complete the check above the Send button.'); return; }

        const btn = $('submit');
        btn.disabled = true; btn.textContent = 'Sending...';
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 25000);
        try {
            const payload = Object.assign({}, result.clean, { consent: true, image: state.image || '', website: $('website').value, turnstileToken: token });
            const res = await fetch(SITE.inquiryUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctl.signal });
            let data = {};
            try { data = await res.json(); } catch (err) { /* not JSON */ }
            if (res.ok && data.success) {
                form.hidden = true;
                $('ref').textContent = data.id || '';
                const ok = $('success'); ok.hidden = false; ok.focus(); if (ok.scrollIntoView) ok.scrollIntoView({ block: 'start' });
                return;
            }
            if (res.status === 400 && data.errors) showErrors(data.errors);
            else if (res.status === 413) banner('That picture is too large. Please remove it or choose a smaller one.');
            else if (res.status === 429) banner('Too many requests from your connection. Please try again in a little while.');
            else if (res.status === 403) { banner('The spam check failed. Please try again.'); if (state.turnstileWidget !== null && window.turnstile) window.turnstile.reset(state.turnstileWidget); }
            else banner('Something went wrong on our side. Please try again, or contact us directly.');
        } catch (err) {
            banner(err.name === 'AbortError' ? 'That took too long. Please check your connection and try again.' : 'We could not reach the server. Please check your connection and try again.');
        } finally {
            clearTimeout(timer);
            btn.disabled = false; btn.textContent = 'Send request';
        }
    });
})();
