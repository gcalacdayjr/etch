// ==========================================================
// INQUIRY-DETAIL.JS
// Domain: the full-screen detail of one website inquiry: tap-to-call / text / email, the request, claim,
// assign (Superuser), status, internal notes, and "Create quotation" (pre-fills the New Quotation form).
// Adds methods to InquiryManager (inquiries.js, loaded first). Markup: js/modals/inquiry.js.
// Worker actions: claimInquiry, updateInquiry, processForm (with inquiryId).
// ==========================================================

Object.assign(window.InquiryManager, {
    STATUSES: ['New', 'Contacted', 'Quoted', 'Won', 'Lost', 'Spam'],

    _isSuper() { return typeof sessionRole !== 'undefined' && sessionRole === 'Superuser'; },

    // An Agent may work on inquiries assigned to them; an unassigned one must be claimed first.
    _canWork(inq) { return this._isSuper() || (!!inq.assigned_agent_id && inq.assigned_agent_id === sessionId); },

    openDetail(id) {
        const inq = this.state.items.find(i => i.id === id);
        if (!inq) return;
        this.state.current = inq;
        this.renderDetail();
        openFSModal('inquiryModal');
    },

    renderDetail() {
        const inq = this.state.current;
        if (!inq) return;
        const $ = (id) => document.getElementById(id);
        const canWork = this._canWork(inq);

        $('inqTitle').textContent = inq.name;
        $('inqRef').textContent = inq.ref + ' · received ' + this.ago(inq.created_at);
        const badge = $('inqStatusBadge');
        badge.className = this.statusClass(inq.status);
        badge.style.cssText = 'width:auto;cursor:default';
        badge.textContent = inq.status;
        $('inqCompany').textContent = [inq.company, inq.position].filter(Boolean).join(' · ') || 'Individual customer';

        // contact actions: only real, safe links
        const digits = String(inq.contact || '').replace(/[^\d+]/g, '');
        const emailOk = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(inq.email || '');
        const setLink = (id, href) => { const a = $(id); if (href) { a.setAttribute('href', href); a.removeAttribute('aria-disabled'); } else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); } };
        setLink('inqCall', digits.length >= 7 ? 'tel:' + digits : '');
        setLink('inqText', digits.length >= 7 ? 'sms:' + digits : '');
        setLink('inqEmail', emailOk ? 'mailto:' + inq.email : '');
        $('inqPhone').textContent = inq.contact || '';
        $('inqMail').textContent = inq.email || '';

        // request details (text only)
        const dl = $('inqDetails');
        dl.textContent = '';
        const rows = [['Product', inq.product], ['Material', inq.material], ['Quantity', inq.quantity], ['Preferred date', inq.delivery_date],
            ['Address', inq.address], ['Referred by', inq.referred_by], ['Notes from customer', inq.notes]];
        for (const [label, value] of rows) {
            if (value === null || value === undefined || value === '') continue;
            const row = document.createElement('div');
            const dt = document.createElement('dt'); dt.className = 'text-xs font-bold text-gray-400'; dt.textContent = label;
            const dd = document.createElement('dd'); dd.className = 'text-gray-800 whitespace-pre-line break-words'; dd.textContent = String(value);
            row.append(dt, dd); dl.append(row);
        }
        const photoBtn = $('inqPhotoBtn');
        if (inq.image_url) { $('inqPhoto').src = formatImageUrl(inq.image_url); photoBtn.classList.remove('hidden'); } else { photoBtn.classList.add('hidden'); $('inqPhoto').removeAttribute('src'); }

        // follow-up
        $('inqAssigned').textContent = inq.assigned_agent_id ? (inq.assigned_name || 'Assigned') : 'Nobody yet';
        $('inqClaim').classList.toggle('hidden', !!inq.assigned_agent_id);
        const sel = $('inqAssign');
        sel.classList.toggle('hidden', !this._isSuper());
        if (this._isSuper()) {
            sel.textContent = '';
            const none = document.createElement('option'); none.value = ''; none.textContent = 'Unassigned'; sel.append(none);
            for (const a of (typeof sessionAgents !== 'undefined' ? sessionAgents : [])) { const o = document.createElement('option'); o.value = a.id; o.textContent = a.name || a.username; sel.append(o); }
            sel.value = inq.assigned_agent_id || '';
        }
        const chips = $('inqStatusChips');
        chips.textContent = '';
        for (const s of this.STATUSES) {
            const b = document.createElement('button');
            b.type = 'button'; b.dataset.status = s; b.textContent = s; b.disabled = !canWork;
            b.setAttribute('aria-pressed', String(inq.status === s));
            b.className = 'px-3 rounded-full border text-xs font-bold ' + (inq.status === s ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-600 border-gray-300') + (canWork ? '' : ' opacity-50');
            b.style.minHeight = '40px';
            chips.append(b);
        }
        $('inqLockNote').classList.toggle('hidden', canWork);
        $('inqNotes').value = inq.internal_notes || '';
        $('inqNotes').disabled = !canWork;
        $('inqSaveNotes').disabled = !canWork;
        $('inqQuoteLink').classList.toggle('hidden', !inq.quotation_number);
        $('inqQuoteNo').textContent = inq.quotation_number || '';
        $('inqCreateQuote').textContent = inq.quotation_number ? 'Create another quotation' : 'Create quotation';
    },

    // Update the open inquiry on the screen and in the list without waiting for another load
    _patch(fields) {
        Object.assign(this.state.current, fields);
        const i = this.state.items.findIndex(x => x.id === this.state.current.id);
        if (i > -1) this.state.items[i] = this.state.current;
        this.render();
        this.renderDetail();
        this.refreshBadge();
    },

    async claim() {
        const inq = this.state.current;
        if (!inq) return;
        const res = await apiCall('claimInquiry', { id: inq.id });
        if (res.success) {
            toast('This inquiry is now yours.', 'success');
            this._patch({ assigned_agent_id: sessionId, assigned_name: (typeof sessionDisplayName !== 'undefined' && sessionDisplayName) || sessionName });
        } else {
            toast(res.message || 'Could not claim it.', 'error');
            this.load(); // someone else may have taken it
        }
    },

    async setStatus(status) {
        const inq = this.state.current;
        if (!inq || !this._canWork(inq) || inq.status === status) return;
        const res = await apiCall('updateInquiry', { id: inq.id, status });
        if (res.success) { toast('Status: ' + status, 'success'); this._patch({ status }); }
        else toast(res.message || 'Could not update.', 'error');
    },

    async saveNotes() {
        const inq = this.state.current;
        if (!inq || !this._canWork(inq)) return;
        const notes = document.getElementById('inqNotes').value;
        const res = await apiCall('updateInquiry', { id: inq.id, notes });
        if (res.success) { toast('Notes saved.', 'success'); this._patch({ internal_notes: notes.trim() }); }
        else toast(res.message || 'Could not save.', 'error');
    },

    async assign(agentId) {
        const inq = this.state.current;
        if (!inq || !this._isSuper()) return;
        const res = await apiCall('updateInquiry', { id: inq.id, assignedAgentId: agentId });
        if (res.success) {
            const opt = [...document.querySelectorAll('#inqAssign option')].find(o => o.value === agentId);
            toast(agentId ? 'Assigned.' : 'Unassigned.', 'success');
            this._patch({ assigned_agent_id: agentId || null, assigned_name: agentId && opt ? opt.textContent : null });
        } else { toast(res.message || 'Could not assign.', 'error'); this.renderDetail(); }
    },

    createQuotation() {
        const inq = this.state.current;
        if (!inq) return;
        openNewQuotationModal();
        window.QuotationFormManager.prefillFromInquiry(inq);
    },

    initDetail() {
        const $ = (id) => document.getElementById(id);
        $('inqClaim')?.addEventListener('click', () => this.claim());
        $('inqSaveNotes')?.addEventListener('click', () => this.saveNotes());
        $('inqCreateQuote')?.addEventListener('click', () => this.createQuotation());
        $('inqAssign')?.addEventListener('change', (e) => this.assign(e.target.value));
        $('inqStatusChips')?.addEventListener('click', (e) => { const b = e.target.closest('button[data-status]'); if (b) this.setStatus(b.dataset.status); });
        $('inqPhotoBtn')?.addEventListener('click', () => { const img = $('modalImageSrc'); if (img) { img.src = $('inqPhoto').src; openFSModal('imageModal'); } });
    }
});

window.InquiryManager.initDetail();
