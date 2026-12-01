// ==========================================================
// DASHBOARD-CARDS.JS
// Project cards and list rows (grid/list HTML), per-project money numbers, change-customer sheet.
// Adds methods to DashboardManager (defined in dashboard.js, loaded first).
// ==========================================================

Object.assign(window.DashboardManager, {
    _processProjectData(filteredProj, role) {
        return filteredProj.map(p => {
            let pSales = 0, pExp = 0;
            const txs = p.transactions || [];
            
            txs.forEach(t => {
                const amt = Number(t.amount);
                if (t.type === 'Sales') pSales += amt;
                else if (t.type === 'Expense') pExp += amt;
            });

            const isTaxable = (p.is_taxable !== 0);
            const taxAmt = isTaxable ? (pSales * 0.08) : 0;
            pExp += taxAmt;
            
            const netBeforeShares = pSales - pExp;
            const hasCo = p.co_agent && p.co_agent.trim() !== "";
            const shareRatio = hasCo ? (1 / 3) : 0.5;
            const totalAgentGrossShares = netBeforeShares * shareRatio * (hasCo ? 2 : 1);
            const pNetToCompany = netBeforeShares - totalAgentGrossShares;
            
            const thumbUrl = p.thumbnail_url ? formatImageUrl(p.thumbnail_url) : (typeof sessionFallbackThumb !== 'undefined' ? sessionFallbackThumb : '');
            
            if (role === 'superuser') {
                return { p, pSales, pExp, taxAmt, totalAgentGrossShares, pNetToCompany, thumbUrl, rawExp: pExp - taxAmt };
            } else {
                const grossShare = netBeforeShares * shareRatio;
                const myDeds = txs.filter(t => t.type === 'Deduction' && t.agent_id === (typeof sessionId !== 'undefined' ? sessionId : '')).reduce((sum, t) => sum + Number(t.amount), 0);
                const myAbonos = txs.filter(t => t.type === 'Abono' && t.agent_id === (typeof sessionId !== 'undefined' ? sessionId : '')).reduce((sum, t) => sum + Number(t.amount), 0);
                const netPayout = grossShare - myDeds + myAbonos;
                return { p, grossShare, myDeds, myAbonos, netPayout, thumbUrl };
            }
        });
    },

    _renderProjectGridView(container, projData, role) {
        container.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';
        container.innerHTML = projData.map(data => this._buildCardHTML(data, role, 'grid')).join('');
    },

    _renderProjectListView(container, projData, role) {
        container.className = 'flex flex-col gap-2';
        container.innerHTML = projData.map(data => this._buildCardHTML(data, role, 'list')).join('');
    },

    _buildCardHTML(data, role, layout) {
        const { p, thumbUrl } = data;
        const pDate = new Date(p.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        const isHidden = (typeof amountsHidden !== 'undefined') ? amountsHidden : false;
        
        const custName = p.customer_name || 'No Customer Linked';
        const editBtn = role === 'superuser' 
            ? `<button onclick="DashboardManager.openEditCustomerModal('${p.id}', '${p.customer_id}', event)" class="ml-1 text-indigo-400 hover:text-indigo-600 transition" title="Edit Customer"><svg class="w-3 h-3 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></button>` 
            : '';

        const customerBlockHTML = `<div class="flex items-center text-[10px] text-indigo-600 font-bold mb-1 w-full truncate"><span class="truncate uppercase tracking-wider">${escapeHtml(custName)}</span> ${editBtn}</div>`;

        const soaBtnHTML = p.status === 'Delivered' 
            ? `<button onclick="generateSOAForProject('${p.id}', event)" class="mt-2 w-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold py-1.5 rounded text-xs transition border border-indigo-200 flex items-center justify-center gap-1"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg> Preview SOA</button>`
            : '';

        if (layout === 'grid') {
            const metricsHTML = role === 'superuser' 
                ? `<div class="flex justify-between text-xs"><span class="text-gray-400">Sales</span><span class="font-bold text-emerald-600">${typeof fmt !== 'undefined' ? fmt(data.pSales) : data.pSales}</span></div>
                   <div class="flex justify-between text-xs"><span class="text-gray-400">Expenses</span><span class="font-bold text-red-500">${isHidden ? '***' : '-₱' + data.pExp.toLocaleString(undefined,{minimumFractionDigits:2})}</span></div>
                   <div class="flex justify-between text-xs pb-1.5 border-b border-gray-100"><span class="text-gray-400">Agent Shares</span><span class="font-bold text-orange-500">${isHidden ? '***' : '-₱' + data.totalAgentGrossShares.toLocaleString(undefined,{minimumFractionDigits:2})}</span></div>
                   <div class="flex justify-between text-xs pt-0.5"><span class="font-bold text-indigo-900">Net to Co.</span><span class="font-black text-indigo-700">${typeof fmt !== 'undefined' ? fmt(data.pNetToCompany) : data.pNetToCompany}</span></div>`
                : `<div class="flex justify-between text-xs"><span class="text-gray-400">Gross Share</span><span class="font-bold text-emerald-600">${typeof fmt !== 'undefined' ? fmt(data.grossShare) : data.grossShare}</span></div>
                   <div class="flex justify-between text-xs"><span class="text-gray-400">Deductions</span><span class="font-bold text-red-500">${isHidden ? '***' : '-₱' + data.myDeds.toLocaleString(undefined,{minimumFractionDigits:2})}</span></div>
                   <div class="flex justify-between text-xs pb-1.5 border-b border-gray-100"><span class="text-gray-400">Abonos</span><span class="font-bold text-emerald-500">${isHidden ? '***' : '+₱' + data.myAbonos.toLocaleString(undefined,{minimumFractionDigits:2})}</span></div>
                   <div class="flex justify-between text-xs pt-0.5"><span class="font-bold text-indigo-900">Net Takeaway</span><span class="font-black text-indigo-700">${typeof fmt !== 'undefined' ? fmt(data.netPayout) : data.netPayout}</span></div>`;

            return `
            <div class="bg-white rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition overflow-hidden cursor-pointer flex flex-col h-full" onclick="navigateTo(${jsAttr('/ledger/' + encodeURIComponent(p.name))})">
                <div class="flex gap-0 flex-1">
                    <div class="relative w-24 sm:w-28 shrink-0">
                        <img src="${thumbUrl}" class="w-full h-full object-cover object-center absolute inset-0" onerror="this.src=typeof sessionFallbackThumb !== 'undefined' ? sessionFallbackThumb : ''">
                    </div>
                    <div class="flex-1 p-3 flex flex-col justify-between min-w-0">
                        <div>
                            <h3 class="font-bold text-gray-800 truncate text-sm leading-tight">${escapeHtml(p.name)}</h3>
                            ${customerBlockHTML}
                            <p class="text-[9px] text-gray-400 mb-2">${pDate}</p>
                        </div>
                        <div class="space-y-0.5">${metricsHTML}</div>
                    </div>
                </div>
                ${p.status === 'Delivered' ? `<div class="px-3 pb-3 shrink-0">${soaBtnHTML}</div>` : ''}
            </div>`;
        } else {
            const statusColor = p.status === 'Completed' ? 'bg-emerald-400' : (p.status === 'Delivered' ? 'bg-indigo-400' : 'bg-blue-400');
            const statusDot = `<span class="w-2 h-2 rounded-full ${statusColor} shrink-0 inline-block mt-0.5" title="${p.status}"></span>`;
            
            const listStatsHTML = role === 'superuser'
                ? `<span>Sales: <b class="text-emerald-600">${typeof fmt !== 'undefined' ? fmt(data.pSales) : data.pSales}</b></span>
                   <span>Exp: <b class="text-red-500">${isHidden ? '***' : '₱' + data.pExp.toLocaleString(undefined,{minimumFractionDigits:2})}</b></span>
                   <span>Shares: <b class="text-orange-500">${isHidden ? '***' : '₱' + data.totalAgentGrossShares.toLocaleString(undefined,{minimumFractionDigits:2})}</b></span>`
                : `<span>Share: <b class="text-emerald-600">${typeof fmt !== 'undefined' ? fmt(data.grossShare) : data.grossShare}</b></span>
                   <span>Deds: <b class="text-red-500">${isHidden ? '***' : '₱' + data.myDeds.toLocaleString(undefined,{minimumFractionDigits:2})}</b></span>
                   <span>Abono: <b class="text-emerald-500">${isHidden ? '***' : '₱' + data.myAbonos.toLocaleString(undefined,{minimumFractionDigits:2})}</b></span>`;

            const listRightHTML = role === 'superuser'
                ? `<p class="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Net to Co.</p><p class="text-sm font-black text-indigo-700 whitespace-nowrap">${typeof fmt !== 'undefined' ? fmt(data.pNetToCompany) : data.pNetToCompany}</p>`
                : `<p class="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Net Take</p><p class="text-sm font-black text-indigo-700 whitespace-nowrap">${typeof fmt !== 'undefined' ? fmt(data.netPayout) : data.netPayout}</p>`;

            return `
            <div class="bg-white rounded-xl shadow-sm border border-gray-200 hover:shadow-md transition overflow-hidden cursor-pointer flex items-center gap-0" onclick="navigateTo(${jsAttr('/ledger/' + encodeURIComponent(p.name))})">
                <div class="w-16 h-16 shrink-0 self-stretch">
                    <img src="${thumbUrl}" class="w-full h-full object-cover object-center" onerror="this.src=typeof sessionFallbackThumb !== 'undefined' ? sessionFallbackThumb : ''">
                </div>
                <div class="flex-1 px-3 py-2 min-w-0 flex flex-col justify-center gap-0.5">
                    <div class="flex items-start gap-1.5 min-w-0">
                        ${statusDot}
                        <div class="flex-1 min-w-0">
                            <h3 class="font-bold text-gray-800 truncate text-sm leading-tight">${escapeHtml(p.name)}</h3>
                            ${customerBlockHTML}
                        </div>
                    </div>
                    <div class="flex items-center gap-3 text-[10px] text-gray-500 flex-wrap mt-0.5">
                        <span class="text-gray-400">${pDate}</span>
                        ${listStatsHTML}
                    </div>
                </div>
                <div class="shrink-0 px-3 py-2 text-right flex flex-col items-end gap-1 border-l border-gray-100">
                    <div>${listRightHTML}</div>
                    ${p.status === 'Delivered' ? `<button onclick="generateSOAForProject('${p.id}', event)" class="px-2 py-1 bg-indigo-50 text-indigo-700 font-bold rounded text-[10px] border border-indigo-200 hover:bg-indigo-100 transition">View SOA</button>` : ''}
                </div>
            </div>`;
        }
    },

    openEditCustomerModal(projectId, currentCustomerId, e) {
        if (e) e.stopPropagation();
        
        const select = document.getElementById('editProjCustSelect');
        const idInput = document.getElementById('editProjId');
        if (!select || !idInput) return;

        idInput.value = projectId;
        
        let opts = '<option value="">-- Select Customer --</option>';
        if (window.allCustomers) {
            window.allCustomers.sort((a, b) => a.name.localeCompare(b.name)).forEach(c => {
                opts += `<option value="${escapeHtml(c.id)}" ${c.id === currentCustomerId ? 'selected' : ''}>${escapeHtml(c.name)}</option>`;
            });
        }
        select.innerHTML = opts;
        
        if (typeof openFSModal === 'function') openFSModal('editProjectCustomerModal');
    },

    async saveProjectCustomer(e) {
        e.preventDefault();
        const btn = e.target.querySelector('button[type="submit"]');
        if (btn) { btn.innerText = 'Saving...'; btn.disabled = true; }
        
        const projectId = document.getElementById('editProjId').value;
        const customerId = document.getElementById('editProjCustSelect').value;
        
        const res = await apiCall('updateProjectCustomer', { projectId, customerId });
        
        if (btn) { btn.innerText = 'Save Changes'; btn.disabled = false; }
        
        if (res.success) {
            if (typeof closeFSModal === 'function') closeFSModal('editProjectCustomerModal');
            this.fetchAndRender();
        } else {
            toast("Error updating customer: " + res.message);
        }
    }
});

window.saveProjectCustomer = window.DashboardManager.saveProjectCustomer.bind(window.DashboardManager);
