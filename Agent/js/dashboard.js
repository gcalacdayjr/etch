// ==========================================================
// DASHBOARD.JS
// Domain: Macro Dashboard core: tabs, filters, fetch, render orchestration, swipe.
// Project cards/rows: dashboard-cards.js. Money summary + fixed costs: dashboard-metrics.js. Statement button: soa.js.
// ==========================================================

const DashboardManager = {
    state: {
        viewMode: 'grid', // 'grid' | 'list'
        tabStatus: 'In Progress' // 'In Progress' | 'Completed' | 'Delivered' | 'Group B' | 'All'
    },

    _tabOrder: ['all', 'active', 'delivered', 'completed', 'taxable'],

    _viewChosen: false,

    // Show the right grid/list button as selected
    _syncViewToggle() {
        const mode = this.state.viewMode;
        const gridBtn = document.getElementById('projViewToggleGrid');
        const listBtn = document.getElementById('projViewToggleList');
        if (gridBtn && listBtn) {
            const activeClass = 'p-1.5 rounded bg-white text-indigo-600 shadow-sm border border-gray-200 transition';
            const inactiveClass = 'p-1.5 rounded text-gray-400 hover:text-gray-600 transition';
            gridBtn.className = mode === 'grid' ? activeClass : inactiveClass;
            listBtn.className = mode === 'list' ? activeClass : inactiveClass;
            gridBtn.setAttribute('aria-pressed', String(mode === 'grid'));
            listBtn.setAttribute('aria-pressed', String(mode === 'list'));
        }
    },

    setViewMode(mode) {
        this._viewChosen = true; // the person picked one: never override it
        this.state.viewMode = mode;
        this._syncViewToggle();
        this.renderUI();
    },

    _ensureDeliveredTabExists() {
        const activeTab = document.getElementById('dash-btn-active');
        const existingDelivered = document.getElementById('dash-btn-delivered');
        
        // Dynamically inject the Delivered tab into the HTML if it's missing
        if (activeTab && !existingDelivered) {
            const deliveredBtn = document.createElement('button');
            deliveredBtn.id = 'dash-btn-delivered';
            deliveredBtn.className = "tab-btn flex-1 min-w-[72px] py-2.5 px-3 text-xs font-bold text-gray-500 rounded-lg transition whitespace-nowrap hover:bg-white/60";
            deliveredBtn.innerText = "Delivered";
            deliveredBtn.onclick = () => window.switchDashTab('delivered');
            
            // Insert it right after the 'active' (In Progress) tab
            activeTab.parentNode.insertBefore(deliveredBtn, activeTab.nextSibling);
        }
    },

    _ensureCustomerFilterExists() {
        const startInput = document.getElementById('dashStartDate');
        if (startInput && !document.getElementById('dashCustomerFilter')) {
            const container = startInput.parentElement;
            const select = document.createElement('select');
            select.id = 'dashCustomerFilter';
            select.className = "px-3 py-1.5 bg-gray-50 border border-gray-200 rounded text-xs text-gray-600 outline-none";
            select.innerHTML = '<option value="">All Customers</option>';
            select.onchange = () => this.renderUI();
            
            // Insert the filter before the date inputs
            container.insertBefore(select, startInput);
        }
    },

    switchTab(status) {
        // Target #dashboardView to ensure active states reset properly
        document.querySelectorAll('#dashboardView .tab-btn').forEach(btn => {
            btn.className = "tab-btn flex-1 min-w-[72px] py-2.5 px-3 text-xs font-bold text-gray-500 rounded-lg transition whitespace-nowrap hover:bg-white/60";
        });

        const statusMap = { 'all': 'All', 'active': 'In Progress', 'completed': 'Completed', 'delivered': 'Delivered', 'taxable': 'Group B' };
        this.state.tabStatus = statusMap[status] || 'Group B';

        const activeBtn = document.getElementById(`dash-btn-${status}`);
        if (activeBtn) {
            activeBtn.className = "tab-btn active flex-1 min-w-[72px] py-2.5 px-3 text-xs font-bold rounded-lg transition whitespace-nowrap bg-white text-indigo-600 shadow-sm";
        }
        this.renderUI();
    },

    _getCurrentTabKey() {
        const reverseMap = { 'All': 'all', 'In Progress': 'active', 'Completed': 'completed', 'Delivered': 'delivered', 'Group B': 'taxable' };
        return reverseMap[this.state.tabStatus] || 'active';
    },

    swipeToAdjacentTab(direction) {
        const isSuperuser = typeof sessionRole !== 'undefined' && sessionRole === 'Superuser';
        const visibleTabs = this._tabOrder.filter(t => {
            if (t === 'taxable' && !isSuperuser) return false;
            return true;
        });
        const currentKey = this._getCurrentTabKey();
        const currentIdx = visibleTabs.indexOf(currentKey);
        if (currentIdx === -1) return;
        const nextIdx = currentIdx + direction;
        if (nextIdx < 0 || nextIdx >= visibleTabs.length) return;
        this.switchTab(visibleTabs[nextIdx]);
    },

    clearFilters() {
        const sDate = document.getElementById('dashStartDate');
        const eDate = document.getElementById('dashEndDate');
        const custFilter = document.getElementById('dashCustomerFilter');
        
        if (sDate) sDate.value = '';
        if (eDate) eDate.value = '';
        if (custFilter) custFilter.value = '';
        
        this.renderUI();
    },

    _skeletonHTML() {
        return Array(3).fill(`
            <div class="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div class="flex gap-0">
                    <div class="skeleton w-24 sm:w-28 h-[110px] shrink-0"></div>
                    <div class="flex-1 p-3 flex flex-col justify-between">
                        <div class="skeleton h-4 w-3/4 rounded mb-2"></div>
                        <div class="space-y-1.5">
                            <div class="skeleton h-3 w-full rounded"></div>
                            <div class="skeleton h-3 w-5/6 rounded"></div>
                            <div class="skeleton h-3 w-4/6 rounded"></div>
                            <div class="skeleton h-3 w-3/4 rounded"></div>
                        </div>
                    </div>
                </div>
            </div>`).join('');
    },

    async fetchAndRender() {
        this._ensureDeliveredTabExists();
        this._ensureCustomerFilterExists();

        // First load on a phone: compact list rows (fewer big cards). The person can still switch to grid.
        if (!this._viewChosen) {
            this._viewChosen = true;
            if (window.matchMedia && window.matchMedia('(max-width: 639px)').matches) {
                this.state.viewMode = 'list';
                this._syncViewToggle();
            }
        }
        
        const container = document.getElementById('dashProjectsContainer');
        if (!container) return;
        
        container.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';
        container.innerHTML = this._skeletonHTML();

        try {
            const res = await apiCall("getDashboardData", {
                agentId: typeof sessionId !== 'undefined' ? sessionId : '',
                agentName: typeof sessionName !== 'undefined' ? sessionName : '',
                role: typeof sessionRole !== 'undefined' ? sessionRole : ''
            });

            if (res && res.success) {
                window.allProjects = res.data.projects || [];
                window.globalFixedCosts = res.data.fixedCosts || [];
                window.allCustomers = res.data.customers || [];
                
                // Populate Customer Filter Select
                const custFilter = document.getElementById('dashCustomerFilter');
                if (custFilter && window.allCustomers.length > 0) {
                    const currentVal = custFilter.value;
                    let opts = '<option value="">All Customers</option>';
                    window.allCustomers.sort((a, b) => a.name.localeCompare(b.name)).forEach(c => {
                        opts += `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`;
                    });
                    custFilter.innerHTML = opts;
                    custFilter.value = currentVal; // Restore filter value if it existed
                }

                this.renderUI();
            } else {
                container.innerHTML = "<p class='col-span-full text-center py-6 text-gray-500 font-bold'>Failed to load dashboard data.</p>";
            }
        } catch (error) {
            console.error("Dashboard Fetch Error:", error);
            if (container) {
                container.innerHTML = "<p class='col-span-full text-center py-6 text-red-500 font-bold'>Error loading dashboard.</p>";
            }
        }
    },

    renderUI() {
        const groupBBtn = document.getElementById('dash-btn-taxable');
        if (groupBBtn) {
            if (typeof sessionRole !== 'undefined' && sessionRole !== 'Superuser') {
                groupBBtn.classList.add('hidden');
                if (this.state.tabStatus === 'Group B') this.switchTab('active');
            } else {
                groupBBtn.classList.remove('hidden');
            }
        }

        const startInput = document.getElementById('dashStartDate');
        const endInput = document.getElementById('dashEndDate');
        const custFilter = document.getElementById('dashCustomerFilter');
        
        const sDate = startInput ? startInput.value : '';
        const eDate = endInput ? endInput.value : '';
        const selectedCustomerId = custFilter ? custFilter.value : '';

        // Filters button shows how many filters are on
        const filterCount = (sDate || eDate ? 1 : 0) + (selectedCustomerId ? 1 : 0);
        const badge = document.getElementById('dashFilterBadge');
        if (badge) { badge.innerText = String(filterCount); badge.classList.toggle('hidden', filterCount === 0); }
        const filterBtn = document.getElementById('dashFilterBtn');
        if (filterBtn) {
            filterBtn.classList.toggle('border-indigo-300', filterCount > 0);
            filterBtn.classList.toggle('text-indigo-700', filterCount > 0);
        }
        
        let filteredProj = window.allProjects || [];
        let activeFC = window.globalFixedCosts || [];

        // 1. Filter by Status
        if (this.state.tabStatus === 'In Progress') filteredProj = filteredProj.filter(p => p.status === 'In Progress');
        else if (this.state.tabStatus === 'Completed') filteredProj = filteredProj.filter(p => p.status === 'Completed');
        else if (this.state.tabStatus === 'Delivered') filteredProj = filteredProj.filter(p => p.status === 'Delivered');
        else if (this.state.tabStatus === 'Group B') filteredProj = filteredProj.filter(p => p.is_taxable !== 0);

        // 2. Filter by Customer
        if (selectedCustomerId) {
            filteredProj = filteredProj.filter(p => p.customer_id === selectedCustomerId);
        }

        // 3. Filter by Date Range
        if (sDate || eDate) {
            const start = sDate ? new Date(sDate + 'T00:00:00') : new Date('2000-01-01');
            const end = eDate ? new Date(eDate + 'T23:59:59') : new Date('2100-01-01');

            filteredProj = filteredProj.filter(p => {
                let pDate = new Date(p.created_at);
                if (p.transactions && p.transactions.length > 0) {
                    const latestTx = p.transactions.reduce((latest, t) => new Date(t.created_at) > new Date(latest.created_at) ? t : latest, p.transactions[0]);
                    pDate = new Date(latestTx.created_at);
                }
                return pDate >= start && pDate <= end;
            });

            activeFC = activeFC.filter(fc => {
                const fcDate = new Date(fc.created_at);
                return fcDate >= start && fcDate <= end;
            });
        }

        filteredProj.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        const countEl = document.getElementById('dashCount');
        if (countEl) countEl.innerText = filteredProj.length + (filteredProj.length === 1 ? ' project' : ' projects');
        const container = document.getElementById('dashProjectsContainer');
        
        if (!container) return; // Fail safe

        if (typeof sessionRole !== 'undefined' && sessionRole === 'Superuser') {
            this._renderAdminView(container, filteredProj, activeFC);
        } else {
            this._renderAgentView(container, filteredProj);
        }
    },

    _hasActiveFilters() {
        return !!(document.getElementById('dashStartDate')?.value || document.getElementById('dashEndDate')?.value || document.getElementById('dashCustomerFilter')?.value);
    },

    // Friendly empty state: say why it is empty and what to do next.
    _emptyHTML(isAgent) {
        if (this._hasActiveFilters()) {
            return `<div class="col-span-full text-center py-10">
                <p class="text-gray-700 font-bold mb-1">No projects match these filters</p>
                <p class="text-sm text-gray-500 mb-3">Try a wider date range or another customer.</p>
                <button onclick="clearDashFilters()" style="min-height:44px" class="px-4 rounded-lg border border-indigo-200 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 font-bold text-sm transition">Clear filters</button>
            </div>`;
        }
        return `<div class="col-span-full text-center py-10">
            <p class="text-gray-700 font-bold mb-1">No ${escapeHtml(this.state.tabStatus === 'All' ? '' : this.state.tabStatus.toLowerCase() + ' ')}projects yet</p>
            <p class="text-sm text-gray-500">Tap the + button below to create a project.</p>
        </div>`;
    },

    _renderAdminView(container, filteredProj, activeFC) {
        const adminDash = document.getElementById('adminDashboard');
        const agentDash = document.getElementById('agentDashboard');
        
        if (adminDash) adminDash.classList.remove('hidden');
        if (agentDash) agentDash.classList.add('hidden');

        if (filteredProj.length === 0) {
            container.className = 'grid grid-cols-1';
            container.innerHTML = this._emptyHTML(false);
        } else {
            const projData = this._processProjectData(filteredProj, 'superuser');
            if (this.state.viewMode === 'list') this._renderProjectListView(container, projData, 'superuser');
            else this._renderProjectGridView(container, projData, 'superuser');
            this._updateAdminMetrics(projData, activeFC);
        }
    },

    _renderAgentView(container, filteredProj) {
        const adminDash = document.getElementById('adminDashboard');
        const agentDash = document.getElementById('agentDashboard');
        
        if (adminDash) adminDash.classList.add('hidden');
        if (agentDash) agentDash.classList.remove('hidden');

        let totalAgentShare = 0;
        if (filteredProj.length === 0) {
            container.className = 'grid grid-cols-1';
            container.innerHTML = this._emptyHTML(true);
        } else {
            const projData = this._processProjectData(filteredProj, 'agent');
            projData.forEach(d => totalAgentShare += d.grossShare);
            if (this.state.viewMode === 'list') this._renderProjectListView(container, projData, 'agent');
            else this._renderProjectGridView(container, projData, 'agent');
        }
        
        const shareEl = document.getElementById('agentGrossShare');
        if (shareEl && typeof fmt !== 'undefined') {
            shareEl.innerText = fmt(totalAgentShare);
        }
    },

    // ==========================================
    // SWIPE GESTURE INIT FOR DASHBOARD TABS
    // ==========================================
    initSwipeGesture() {
        const view = document.getElementById('dashboardView');
        if (!view) return;
        let startX = 0, startY = 0;

        view.addEventListener('touchstart', (e) => {
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
        }, { passive: true });

        view.addEventListener('touchend', (e) => {
            const dx = e.changedTouches[0].clientX - startX;
            const dy = e.changedTouches[0].clientY - startY;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                DashboardManager.swipeToAdjacentTab(dx < 0 ? 1 : -1);
            }
        }, { passive: true });
    }
};

// ==========================================
// EVENT LISTENERS & GLOBAL EXPORTS
// ==========================================

document.addEventListener('DOMContentLoaded', () => DashboardManager.initSwipeGesture());
if (document.readyState !== 'loading') DashboardManager.initSwipeGesture();

window.DashboardManager = DashboardManager; // Expose full object for inline onclick functions
window.setProjectViewMode = DashboardManager.setViewMode.bind(DashboardManager);
window.switchDashTab = DashboardManager.switchTab.bind(DashboardManager);
window.clearDashFilters = DashboardManager.clearFilters.bind(DashboardManager);
window.renderDashboardUI = DashboardManager.renderUI.bind(DashboardManager);
window.fetchAndRenderDashboard = DashboardManager.fetchAndRender.bind(DashboardManager);

