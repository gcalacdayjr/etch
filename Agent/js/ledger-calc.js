// ==========================================================
// LEDGER-CALC.JS
// Ledger numbers: profit/cash tables, agent shares, payout cards, and the Deduction/Abono detail list.
// ==========================================================

function refreshLedgerCalculation() {
    if (!currentProject) return;
    const p = currentProject;

    const ledgerFAB = document.getElementById('ledgerFAB');
    if (ledgerFAB) ledgerFAB.onclick = () => _openRecordForm(p);

    let rows = "";
    let totalSales = 0, totalExpenses = 0;

    const salesItems = p.transactions.filter(t => t.type === 'Sales');
    const expenseItems = p.transactions.filter(t => t.type === 'Expense');

    // --- SALES SECTION ---
    if (salesItems.length > 0) {
        rows += `<tr><td colspan="3" class="px-2 py-1.5 bg-emerald-50 text-emerald-800 font-bold text-xs uppercase tracking-wide border-y border-emerald-100">Sales & Billings</td></tr>`;
        salesItems.forEach(t => {
            const amt = Number(t.amount);
            totalSales += amt;
            let trClickAttr = "", trStyleAttr = "", iconHtml = "";
            if (t.receipt_url) {
                const imgUrl = formatImageUrl(t.receipt_url);
                trClickAttr = `onclick="openFSModal('imageModal'); document.getElementById('modalImageSrc').src='${imgUrl}'" title="View Receipt"`;
                trStyleAttr = "cursor-pointer hover:bg-emerald-50 transition";
                iconHtml = ` <svg class="w-4 h-4 inline text-emerald-500 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>`;
            }
            const dt = localDateStr(parseDbDate(t.created_at));
            rows += `<tr ${trClickAttr} class="${trStyleAttr} border-b border-gray-50">
                <td class="px-2 py-2 whitespace-nowrap text-xs text-gray-500 align-top">${dt}</td>
                <td class="px-2 py-2 text-gray-700 w-full whitespace-normal break-words leading-tight text-sm">${escapeHtml(t.description)}${iconHtml}</td>
                <td class="px-2 py-2 text-right font-bold text-emerald-700 whitespace-nowrap align-top">${fmt(amt)}</td>
            </tr>`;
        });
    }

    // --- EXPENSES SECTION ---
    const isGovDue = document.getElementById('govDueCheck').checked;
    const govDueAmt = isGovDue ? (totalSales * 0.08) : 0;
    
    if (expenseItems.length > 0 || isGovDue) {
        rows += `<tr><td colspan="3" class="px-2 py-1.5 bg-red-50 text-red-800 font-bold text-xs uppercase tracking-wide border-y border-red-100">Expenses</td></tr>`;
        expenseItems.forEach(t => {
            const amt = Number(t.amount);
            totalExpenses += amt;
            let trClickAttr = "", trStyleAttr = "", iconHtml = "";
            if (t.receipt_url) {
                const imgUrl = formatImageUrl(t.receipt_url);
                trClickAttr = `onclick="openFSModal('imageModal'); document.getElementById('modalImageSrc').src='${imgUrl}'" title="View Receipt"`;
                trStyleAttr = "cursor-pointer hover:bg-red-50 transition";
                iconHtml = ` <svg class="w-4 h-4 inline text-red-500 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>`;
            }
            const dt = localDateStr(parseDbDate(t.created_at));
            rows += `<tr ${trClickAttr} class="${trStyleAttr} border-b border-gray-50">
                <td class="px-2 py-2 whitespace-nowrap text-xs text-gray-500 align-top">${dt}</td>
                <td class="px-2 py-2 text-gray-700 w-full whitespace-normal break-words leading-tight text-sm">${escapeHtml(t.description)}${iconHtml}</td>
                <td class="px-2 py-2 text-right font-bold text-gray-800 whitespace-nowrap align-top">${fmt(amt)}</td>
            </tr>`;
        });

        if (isGovDue) {
            rows += `<tr class="border-b border-gray-50 bg-orange-50/50">
                <td class="px-2 py-2 whitespace-nowrap text-xs text-gray-400 align-top">-</td>
                <td class="px-2 py-2 text-gray-500 italic w-full whitespace-normal break-words leading-tight text-sm">Tax (8%)</td>
                <td class="px-2 py-2 text-right font-bold text-gray-500 whitespace-nowrap align-top">${fmt(govDueAmt)}</td>
            </tr>`;
            totalExpenses += govDueAmt;
        }
    }

    if (rows === "") {
        rows = "<tr><td colspan='3' class='text-center py-6 text-gray-500 font-semibold'>No main ledger records.</td></tr>";
    }

    document.getElementById('ledgerBody').innerHTML = rows;

    const netBeforeShares = totalSales - totalExpenses;
    const hasCoAgent = p.coAgent && p.coAgent.trim() !== "";
    const shareRatio = hasCoAgent ? (1 / 3) : 0.5;
    const mainGrossShare = netBeforeShares * shareRatio;
    const coGrossShare = hasCoAgent ? (netBeforeShares * shareRatio) : 0;
    const netToCompany = netBeforeShares - (mainGrossShare + coGrossShare);

    if (sessionRole === 'Superuser') {
        document.getElementById('ledgerNetProfitLabel').innerText = 'Net to Company';
        document.getElementById('topNetProfit').innerHTML = fmt(netToCompany);
    } else {
        document.getElementById('ledgerNetProfitLabel').innerText = 'Net Project Profit';
        document.getElementById('topNetProfit').innerHTML = fmt(netBeforeShares);
    }

    let shareHTML = '';
    if (sessionRole === 'Superuser') {
        shareHTML += _generatePayoutHTML(p, p.mainAgentId, p.mainAgent, mainGrossShare);
        if (hasCoAgent) shareHTML += _generatePayoutHTML(p, p.coAgentId, p.coAgent, coGrossShare);
    } else {
        shareHTML += _generatePayoutHTML(p, sessionId, sessionName, netBeforeShares * shareRatio);
    }
    document.getElementById('shareDisplay').innerHTML = shareHTML;

    // --- CASH FLOW SECTION ---
    let cashRows = "";
    let runningCashBal = 0;
    let totalPayments = 0;
    
    const payments = [];
    const abonos = [];
    const expensesCash = [];
    const deductions = [];

    p.transactions.forEach(t => {
        if (!['Payment', 'Abono', 'Expense', 'Deduction'].includes(t.type)) return;
        
        const amt = Number(t.amount);
        if (t.type === 'Payment' || t.type === 'Abono') {
            runningCashBal += amt;
            if (t.type === 'Payment') { totalPayments += amt; payments.push(t); }
            if (t.type === 'Abono') abonos.push(t);
        } else {
            runningCashBal -= amt;
            if (t.type === 'Expense') expensesCash.push(t);
            if (t.type === 'Deduction') deductions.push(t);
        }
    });

    const renderCashGroup = (title, items, isPositive) => {
        if (items.length === 0) return "";
        const colorClass = isPositive ? 'emerald' : 'red';
        let html = `<tr><td colspan="3" class="px-2 py-1.5 bg-${colorClass}-50 text-${colorClass}-800 font-bold text-xs uppercase tracking-wide border-y border-${colorClass}-100">${title}</td></tr>`;
        
        items.forEach(t => {
            let trClickAttr = "", trStyleAttr = "", iconHtml = "";
            if (t.receipt_url) {
                const imgUrl = formatImageUrl(t.receipt_url);
                trClickAttr = `onclick="openFSModal('imageModal'); document.getElementById('modalImageSrc').src='${imgUrl}'" title="View Receipt"`;
                trStyleAttr = `cursor-pointer hover:bg-${colorClass}-50 transition`;
                iconHtml = ` <svg class="w-4 h-4 inline text-${colorClass}-500 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>`;
            }
            const dt = localDateStr(parseDbDate(t.created_at));
            const amtStr = fmt(Number(t.amount));
            const displayAmt = isPositive ? `<span class="text-emerald-700 font-black">${amtStr}</span>` : `<span class="text-red-500 font-bold">-${amtStr}</span>`;

            html += `<tr ${trClickAttr} class="${trStyleAttr} border-b border-gray-50">
                <td class="px-2 py-2 whitespace-nowrap text-xs text-gray-500 align-top">${dt}</td>
                <td class="px-2 py-2 text-gray-700 w-full whitespace-normal break-words leading-tight text-sm">${escapeHtml(t.description)}${iconHtml}</td>
                <td class="px-2 py-2 text-right whitespace-nowrap align-top">${displayAmt}</td>
            </tr>`;
        });
        return html;
    };

    cashRows += renderCashGroup('Payments', payments, true);
    cashRows += renderCashGroup('Abono', abonos, true);
    cashRows += renderCashGroup('Expenses', expensesCash, false);
    cashRows += renderCashGroup('Deductions', deductions, false);

    if (cashRows === "") {
        cashRows = "<tr><td colspan='3' class='text-center py-6 text-gray-500 font-semibold'>No cash transactions.</td></tr>";
    }

    document.getElementById('cashBody').innerHTML = cashRows;
    document.getElementById('totalCashBal').innerHTML = fmt(runningCashBal);
    document.getElementById('unpaidBal').innerHTML = fmt(totalSales - totalPayments);
}

function _generatePayoutHTML(p, targetAgentId, targetAgentName, grossShare) {
    const myDeductions = p.transactions.filter(t => t.type === 'Deduction' && t.agent_id === targetAgentId).reduce((sum, t) => sum + Number(t.amount), 0);
    const myAbonos = p.transactions.filter(t => t.type === 'Abono' && t.agent_id === targetAgentId).reduce((sum, t) => sum + Number(t.amount), 0);
    const finalPayout = grossShare - myDeductions + myAbonos;
    
    return `<div class="bg-indigo-50 border border-indigo-100 p-4 rounded-xl mt-3 shadow-sm">
        <div class="flex justify-between items-center text-indigo-900 mb-1.5"><b>${escapeHtml(targetAgentName)} Share:</b><b class="text-base">${fmt(grossShare)}</b></div>
        <div class="flex justify-between items-center text-xs cursor-pointer hover:bg-indigo-100/50 p-1.5 rounded transition border border-transparent hover:border-indigo-200" onclick="openSubLedger('Deduction', ${jsAttr(targetAgentId)}, ${jsAttr(targetAgentName)})">
            <span class="text-red-500 font-semibold">Less Deductions:</span>
            <span class="text-red-500 font-bold">${amountsHidden ? '***' : '- ₱' + myDeductions.toLocaleString(undefined,{minimumFractionDigits:2})}</span>
        </div>
        <div class="flex justify-between items-center text-xs cursor-pointer hover:bg-indigo-100/50 p-1.5 rounded transition border border-transparent hover:border-indigo-200 mt-1" onclick="openSubLedger('Abono', ${jsAttr(targetAgentId)}, ${jsAttr(targetAgentName)})">
            <span class="text-emerald-600 font-semibold">Add Abono:</span>
            <span class="text-emerald-600 font-bold">${amountsHidden ? '***' : '+ ₱' + myAbonos.toLocaleString(undefined,{minimumFractionDigits:2})}</span>
        </div>
        <div class="flex justify-between items-center text-lg mt-3 pt-3 border-t border-indigo-200">
            <b>Total Payout:</b><b class="text-indigo-700">${fmt(finalPayout)}</b>
        </div>
    </div>`;
}


function openSubLedger(type, targetAgentId, targetAgentName) {
    if (!currentProject) return;
    const items = currentProject.transactions.filter(t => t.type === type && t.agent_id === targetAgentId);
    
    document.getElementById('subLedgerTitle').innerText = type + " Details";
    document.getElementById('subLedgerSubtitle').innerText = targetAgentName;
    
    let rows = "";
    if (items.length === 0) {
        rows = "<tr><td colspan='3' class='text-center py-6 text-gray-500 font-semibold'>No records.</td></tr>";
    } else {
        items.forEach(i => {
            let trClickAttr = "", trStyleAttr = "", iconHtml = "";
            if (i.receipt_url) {
                const imgUrl = formatImageUrl(i.receipt_url);
                trClickAttr = `onclick="openFSModal('imageModal'); document.getElementById('modalImageSrc').src='${imgUrl}'"`;
                trStyleAttr = "cursor-pointer hover:bg-gray-100 transition";
                iconHtml = ` <svg class="w-4 h-4 inline text-indigo-500 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>`;
            }
            const dt = localDateStr(parseDbDate(i.created_at));
            rows += `<tr ${trClickAttr} class="${trStyleAttr} border-b border-gray-100">
                <td class="px-2 py-2 whitespace-nowrap text-xs align-top">${dt}</td>
                <td class="px-2 py-2 w-full whitespace-normal break-words leading-tight text-sm">${escapeHtml(i.description)}${iconHtml}</td>
                <td class="px-2 py-2 text-right font-bold text-gray-700 whitespace-nowrap align-top">${fmt(Number(i.amount))}</td>
            </tr>`;
        });
    }
    document.getElementById('subLedgerBody').innerHTML = rows;
    openFSModal('subLedgerModal');
}


window.openSubLedger = openSubLedger;
