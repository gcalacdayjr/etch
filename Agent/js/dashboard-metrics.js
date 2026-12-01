// ==========================================================
// DASHBOARD-METRICS.JS
// Admin money summary (Net Income header, breakdown tables) and the Add Fixed Cost form.
// Adds methods to DashboardManager (defined in dashboard.js, loaded first).
// ==========================================================

Object.assign(window.DashboardManager, {
    _updateAdminMetrics(projData, activeFC) {
        let macroGrossRev = 0, macroProjExp = 0, macroFixedCosts = 0;
        let totalRawExp = 0, totalShares = 0, totalTax = 0;
        let gRows = '', eRows = '', fcRowsHtml = '';
        
        const isHidden = (typeof amountsHidden !== 'undefined') ? amountsHidden : false;

        const sortedFC = [...activeFC].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        
        // Fixed costs are omitted for both 'In Progress' and 'Delivered' views
        const omitFixedCosts = (this.state.tabStatus === 'In Progress' || this.state.tabStatus === 'Delivered');

        if (omitFixedCosts) {
            fcRowsHtml = `<tr><td colspan='3' class='py-8 text-center text-gray-400 font-semibold'>Fixed costs are intentionally omitted in the '${this.state.tabStatus}' view.</td></tr>`;
        } else if (sortedFC.length === 0) {
            fcRowsHtml = "<tr><td colspan='3' class='py-8 text-center font-bold text-gray-400'>No fixed costs recorded for this period.</td></tr>";
        } else {
            sortedFC.forEach(fc => {
                const amt = Number(fc.amount);
                macroFixedCosts += amt;
                const dt = new Date(fc.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                fcRowsHtml += `<tr class="border-b border-gray-50 hover:bg-gray-50 transition">
                    <td class="px-2 py-2 whitespace-nowrap text-xs text-gray-500">${dt}</td>
                    <td class="px-2 py-2 w-1/2 whitespace-normal break-words leading-tight">${escapeHtml(fc.description)}</td>
                    <td class="px-2 py-2 text-right font-bold text-orange-600">${typeof fmt !== 'undefined' ? fmt(amt) : amt}</td>
                </tr>`;
            });
        }

        projData.forEach(({ p, pSales, pExp, taxAmt, totalAgentGrossShares, rawExp }) => {
            macroGrossRev += pSales;
            macroProjExp += (pExp + totalAgentGrossShares);
            totalRawExp += rawExp;
            totalTax += taxAmt;
            totalShares += totalAgentGrossShares;

            const pDate = new Date(p.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
            
            if(typeof fmt !== 'undefined') {
                gRows += `<tr class="hover:bg-gray-50 transition">
                    <td class="px-2 py-2.5"><div class="font-semibold text-gray-800">${escapeHtml(p.name)}</div><div class="text-[10px] text-gray-400">${pDate}</div></td>
                    <td class="px-2 py-2.5 text-right font-bold text-emerald-600">${fmt(pSales)}</td>
                </tr>`;

                const isTaxable = (p.is_taxable !== 0);
                const rowTotal = rawExp + taxAmt + totalAgentGrossShares;
                eRows += `<tr class="hover:bg-gray-50 transition">
                    <td class="px-2 py-2.5"><div class="font-semibold text-gray-800">${escapeHtml(p.name)}</div><div class="text-[10px] text-gray-400">${pDate}</div></td>
                    <td class="px-2 py-2.5 text-right font-bold text-red-500">${fmt(rawExp)}</td>
                    <td class="px-2 py-2.5 text-right font-bold text-orange-500">${fmt(totalAgentGrossShares)}</td>
                    <td class="px-2 py-2.5 text-right font-bold text-yellow-600">${isTaxable ? fmt(taxAmt) : '<span class="text-gray-300">—</span>'}</td>
                    <td class="px-2 py-2.5 text-right font-black text-gray-800">${fmt(rowTotal)}</td>
                </tr>`;
            }
        });

        if(typeof fmt !== 'undefined') {
            const grossRevEl = document.getElementById('dashGrossRev');
            const projExpEl = document.getElementById('dashProjExp');
            const fixedCostEl = document.getElementById('dashFixedCosts');
            const netIncomeEl = document.getElementById('dashNetIncome');
            const fcBodyEl = document.getElementById('fixedCostsBody');
            
            if (grossRevEl) grossRevEl.innerText = fmt(macroGrossRev);
            if (projExpEl) projExpEl.innerText = isHidden ? '***' : '- ₱' + macroProjExp.toLocaleString(undefined, {minimumFractionDigits: 2});
            if (fixedCostEl) fixedCostEl.innerText = isHidden ? '***' : '- ₱' + macroFixedCosts.toLocaleString(undefined, {minimumFractionDigits: 2});
            if (netIncomeEl) netIncomeEl.innerText = fmt(macroGrossRev - macroProjExp - macroFixedCosts);
            if (fcBodyEl) fcBodyEl.innerHTML = fcRowsHtml;

            const grossRevBody = document.getElementById('grossRevBody');
            if (grossRevBody) {
                gRows += `<tr class="border-t-2 border-emerald-200 bg-emerald-50">
                    <td class="px-2 py-2.5 font-black text-emerald-800 uppercase text-xs tracking-wider">Total</td>
                    <td class="px-2 py-2.5 text-right font-black text-emerald-700">${fmt(macroGrossRev)}</td>
                </tr>`;
                grossRevBody.innerHTML = gRows;
            }

            const projExpBody = document.getElementById('projExpBody');
            if (projExpBody) {
                eRows += `<tr class="border-t border-gray-200 bg-gray-50 text-xs text-gray-500 uppercase">
                    <td class="px-2 py-1.5 font-bold">Subtotals</td>
                    <td class="px-2 py-1.5 text-right font-bold text-red-400">${fmt(totalRawExp)}</td>
                    <td class="px-2 py-1.5 text-right font-bold text-orange-400">${fmt(totalShares)}</td>
                    <td class="px-2 py-1.5 text-right font-bold text-yellow-500">${fmt(totalTax)}</td>
                    <td class="px-2 py-1.5 text-right font-black text-gray-600"></td>
                </tr>
                <tr class="border-t-2 border-red-200 bg-red-50">
                    <td class="px-2 py-2.5 font-black text-red-800 uppercase text-xs tracking-wider">Grand Total</td>
                    <td colspan="3"></td>
                    <td class="px-2 py-2.5 text-right font-black text-red-700">${fmt(totalRawExp + totalTax + totalShares)}</td>
                </tr>`;
                projExpBody.innerHTML = eRows;
            }
        }
    },

    async submitFixedCost(e) {
        e.preventDefault();
        const btn = document.getElementById('fcSubmitBtn');
        if (!btn) return;
        
        btn.innerText = "Saving..."; btn.disabled = true;
        
        const dateInput = document.getElementById('fcDate');
        const descInput = document.getElementById('fcDesc');
        const amtInput = document.getElementById('fcAmt');
        
        const res = await apiCall("addFixedCost", {
            date: dateInput ? dateInput.value : new Date().toISOString().split('T')[0],
            description: descInput ? descInput.value : '',
            amount: amtInput ? amtInput.value : 0,
            agentName: typeof sessionName !== 'undefined' ? sessionName : 'Unknown',
            agentId: typeof sessionId !== 'undefined' ? sessionId : ''
        });
        
        btn.innerText = "Save"; btn.disabled = false;
        if (res.success) {
            if (typeof closeFSModal === 'function') closeFSModal('fixedCostModal');
            const form = document.getElementById('fixedCostForm');
            if (form) form.reset();
            if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
            this.fetchAndRender();
        } else {
            toast("Error: " + res.message);
        }
    }
});

const fcForm = document.getElementById('fixedCostForm');
if (fcForm) {
    fcForm.addEventListener('submit', window.DashboardManager.submitFixedCost.bind(window.DashboardManager));
}
