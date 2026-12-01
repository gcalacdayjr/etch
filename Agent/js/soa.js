// ==========================================================
// SOA.JS
// Statement of Account: the unpaid-statements list screen and the per-project "Preview SOA" button.
// The PDF preview itself lives in soa_pdf.js; the Worker action is getStatementOfAccount.
// ==========================================================

// ==========================================
// STATEMENT OF ACCOUNT (SOA)
// ==========================================
async function loadSOA() {
    showLoading("Fetching SOA...");
    const res = await apiCall("getStatementOfAccount", {});
    hideLoading();
    if (res.success) {
        const tbody = document.getElementById('soaTableBody');
        if (res.data.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="py-10 text-center text-gray-500 font-bold">No unpaid delivered projects found.</td></tr>`;
        } else {
            tbody.innerHTML = res.data.map(soa => {
                const overdueBadge = soa.isOverdue ? `<span class="bg-red-100 text-red-600 text-[10px] font-bold px-2 py-0.5 rounded-full ml-2 uppercase tracking-wide">Overdue</span>` : '';
                return `
                <tr class="hover:bg-gray-50 transition border-b border-gray-100">
                    <td class="px-3 py-3">
                        <div class="font-bold text-gray-900">${escapeHtml(soa.customer_name || 'Unlinked Customer')}</div>
                        <div class="text-xs text-gray-500">Proj: ${escapeHtml(soa.project_name)}</div>
                        ${soa.quotation_number ? `<div class="text-[10px] text-indigo-400 font-bold">Quote: ${escapeHtml(soa.quotation_number)}</div>` : ''}
                    </td>
                    <td class="px-3 py-3">
                        <div class="font-bold text-gray-800">INV: ${escapeHtml(soa.invoice_number || 'N/A')}</div>
                        <div class="text-xs text-gray-500">Date: ${soa.invoice_date || '-'}</div>
                        <div class="text-xs ${soa.isOverdue ? 'text-red-500 font-bold' : 'text-gray-500'}">Due: ${soa.due_date || '-'}${overdueBadge}</div>
                    </td>
                    <td class="px-3 py-3 text-right font-semibold text-gray-700">${fmt(soa.totalSales)}</td>
                    <td class="px-3 py-3 text-right font-semibold text-emerald-600">${fmt(soa.totalPaid)}</td>
                    <td class="px-3 py-3 text-right font-black text-red-500">${fmt(soa.balance)}</td>
                    <td class="px-3 py-3 text-center"><button onclick="generateSOAForProject(${jsAttr(soa.project_id)}, event)" class="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded text-xs border border-indigo-200 transition">Preview</button></td>
                </tr>`;
            }).join('');
        }
        openFSModal('soaModal');
        closeAllMenus();
    } else {
        toast("Error loading SOA: " + res.message);
    }
}

// ==========================================
// SOA GENERATION HANDLER
// ==========================================
window.generateSOAForProject = async function(projectId, event) {
    if (event) event.stopPropagation();
    
    if (typeof showLoading === 'function') showLoading("Fetching SOA details...");
    
    try {
        const res = await apiCall('getStatementOfAccount', {});
        if (typeof hideLoading === 'function') hideLoading();
        
        if (res && res.success) {
            const soaData = res.data.find(d => d.project_id === projectId);
            if (soaData) {
                if (typeof openSOAPDFPreview === 'function') {
                    openSOAPDFPreview(soaData);
                } else {
                    toast("SOA viewer script is not loaded properly.");
                }
            } else {
                toast("No statement available. Statements are only generated for delivered projects that still have an unpaid balance.");
            }
        } else {
            toast("Failed to fetch SOA data.");
        }
    } catch (e) {
        if (typeof hideLoading === 'function') hideLoading();
        toast("An error occurred while fetching SOA details.");
        console.error(e);
    }
};

window.loadSOA = loadSOA;
