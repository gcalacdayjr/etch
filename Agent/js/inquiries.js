// ==========================================================
// INQUIRIES.JS
// Domain: the Inquiries tab: website quote requests as a searchable list (New / Mine / All / Closed), paging,
// and the New badge on the tab bar. Detail screen and actions: inquiry-detail.js.
// Worker actions: getInquiries, getInquiryCounts. Role rules are enforced by the Worker, not here.
// ==========================================================

const InquiryManager = {
    state: { tab: 'new', q: '', items: [], hasMore: false, loading: false, seq: 0, timer: null, poll: null },

    TABS: ['new', 'mine', 'all', 'closed'],
    TAB_LABEL: { new: 'New', mine: 'Mine', all: 'All', closed: 'Closed' },
    EMPTY: {
        new: 'No new inquiries. When a customer sends a quote request from the website it shows up here.',
        mine: 'Nothing assigned to you. Claim an inquiry from the New tab to start working on it.',
        all: 'No inquiries yet.',
        closed: 'No closed inquiries.'
    },

    // "3 h ago" from a database time (UTC)
    ago(dbDate) {
        const d = parseDbDate(dbDate);
        if (isNaN(d)) return '';
        const mins = Math.round((Date.now() - d.getTime()) / 60000);
        if (mins < 1) return 'just now';
        if (mins < 60) return mins + ' min ago';
        if (mins < 1440) return Math.round(mins / 60) + ' h ago';
        if (mins < 10080) return Math.round(mins / 1440) + ' d ago';
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    },

    statusClass(status) { return 'status-badge status-' + String(status || '').replace(/\s+/g, ''); },

    // ---------- list ----------
    async load(append) {
        const st = this.state;
        const seq = ++st.seq;
        st.loading = true;
        const list = document.getElementById('inquiryList');
        if (!append && list) list.innerHTML = '<div class="skeleton h-16 w-full rounded-xl"></div><div class="skeleton h-16 w-full rounded-xl"></div>';
        const res = await apiCall('getInquiries', { tab: st.tab, q: st.q, offset: append ? st.items.length : 0, limit: 30 });
        if (seq !== st.seq) return; // a newer request replaced this one
        st.loading = false;
        if (!res || !res.success) {
            if (list) list.innerHTML = `<div class="text-center py-10"><p class="text-gray-700 font-bold mb-1">Could not load inquiries</p><p class="text-sm text-gray-500 mb-3">${escapeHtml((res && res.message) || 'Check your connection.')}</p><button type="button" onclick="InquiryManager.load()" class="px-4 rounded-lg border border-indigo-200 text-indigo-700 bg-indigo-50 font-bold text-sm" style="min-height: 44px;">Try again</button></div>`;
            document.getElementById('inquiryMore')?.classList.add('hidden');
            return;
        }
        const rows = res.data.inquiries || [];
        st.items = append ? st.items.concat(rows) : rows;
        st.hasMore = !!res.data.hasMore;
        this.render();
        this.refreshBadge();
    },

    render() {
        const st = this.state, list = document.getElementById('inquiryList');
        if (!list) return;
        if (!st.items.length) {
            list.innerHTML = `<div class="text-center py-10"><p class="text-gray-700 font-bold mb-1">${st.q ? 'No matches' : 'Nothing here'}</p><p class="text-sm text-gray-500">${escapeHtml(st.q ? 'Try a different search, or pick the All tab.' : this.EMPTY[st.tab])}</p></div>`;
        } else {
            list.innerHTML = st.items.map(i => `
                <button type="button" class="inq-row w-full text-left bg-white rounded-xl border border-gray-200 shadow-sm p-3 hover:shadow-md transition" data-id="${escapeHtml(i.id)}">
                    <div class="flex items-start justify-between gap-2">
                        <p class="font-bold text-gray-900 truncate min-w-0">${escapeHtml(i.name)}${i.company ? ` <span class="font-normal text-gray-400">&middot; ${escapeHtml(i.company)}</span>` : ''}</p>
                        <span class="${this.statusClass(i.status)} shrink-0" style="width:auto">${escapeHtml(i.status)}</span>
                    </div>
                    <p class="text-sm text-gray-600 truncate">${escapeHtml(i.product)} &middot; ${escapeHtml(i.material)} &times; ${escapeHtml(i.quantity)}</p>
                    <p class="text-[11px] text-gray-400 flex justify-between gap-2 mt-0.5"><span class="truncate">${escapeHtml(i.ref)} &middot; ${escapeHtml(this.ago(i.created_at))}</span><span class="shrink-0 ${i.assigned_agent_id ? '' : 'text-amber-600 font-bold'}">${i.assigned_agent_id ? escapeHtml(i.assigned_name || 'Assigned') : 'Unassigned'}</span></p>
                </button>`).join('');
        }
        document.getElementById('inquiryMore')?.classList.toggle('hidden', !st.hasMore);
    },

    switchTab(tab) {
        if (!this.TABS.includes(tab)) return;
        this.state.tab = tab;
        document.querySelectorAll('.tab-btn-inq').forEach(b => {
            const on = b.dataset.tab === tab;
            b.className = 'tab-btn-inq flex-1 min-w-[72px] py-2.5 px-3 text-xs font-bold rounded-lg transition whitespace-nowrap ' + (on ? 'active bg-white text-indigo-600 shadow-sm' : 'text-gray-500 hover:bg-white/60');
            b.setAttribute('aria-pressed', String(on));
        });
        this.load();
    },

    search(value) {
        clearTimeout(this.state.timer);
        this.state.timer = setTimeout(() => { this.state.q = String(value || '').trim(); this.load(); }, 250);
    },

    // ---------- the New badge on the tab bar ----------
    async refreshBadge() {
        if (typeof sessionToken === 'undefined' || !sessionToken) return;
        const res = await apiCall('getInquiryCounts', {});
        const n = res && res.success ? Number(res.data.new) || 0 : 0;
        const badge = document.getElementById('inquiryBadge');
        const btn = document.getElementById('menu-inquiries');
        if (badge) { badge.textContent = n > 99 ? '99+' : String(n); badge.classList.toggle('hidden', n === 0); }
        if (btn) btn.setAttribute('aria-label', n ? `Inquiries, ${n} new` : 'Inquiries');
    },

    startPolling() {
        if (this.state.poll) return;
        this.refreshBadge();
        this.state.poll = setInterval(() => { if (!document.hidden) this.refreshBadge(); }, 90 * 1000);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) this.refreshBadge(); });
    },

    afterQuotation() { // a quotation was made from an inquiry: its status changed
        this.refreshBadge();
        if (!document.getElementById('inquiriesView')?.classList.contains('hidden')) this.load();
    },

    init() {
        const list = document.getElementById('inquiryList');
        list?.addEventListener('click', (e) => {
            const row = e.target.closest('.inq-row');
            if (row && typeof this.openDetail === 'function') this.openDetail(row.dataset.id);
        });
        document.getElementById('inquirySearch')?.addEventListener('input', (e) => this.search(e.target.value));
        document.getElementById('inquiryMore')?.addEventListener('click', () => this.load(true));
        document.getElementById('inquiryRefresh')?.addEventListener('click', () => this.load());
    }
};

InquiryManager.init();
window.InquiryManager = InquiryManager;
window.switchInquiryTab = InquiryManager.switchTab.bind(InquiryManager);
