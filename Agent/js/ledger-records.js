// ==========================================================
// LEDGER-RECORDS.JS
// Record form (multi-entry): add Sales / Payment / Expense / Deduction / Abono rows and save them in one request.
// ==========================================================

// ==========================================
// RECORD FORM — MULTI-ENTRY
// ==========================================

let _recordEntries = [];

function _openRecordForm(p) {
    const hasCoAgent = p.coAgent && p.coAgent.trim() !== "";
    document.getElementById('recProjName').innerText = p.name;

    let agentOpts = `<option value="${escapeHtml(p.mainAgentId)}" data-name="${escapeHtml(p.mainAgent)}">${escapeHtml(p.mainAgent)}</option>`;
    if (hasCoAgent) agentOpts += `<option value="${escapeHtml(p.coAgentId)}" data-name="${escapeHtml(p.coAgent)}">${escapeHtml(p.coAgent)}</option>`;

    if (sessionRole === 'Superuser') {
        document.getElementById('recAgentContainer').classList.remove('hidden');
        document.getElementById('recAgent').innerHTML = agentOpts;
        document.getElementById('recAgent').value = (sessionId === p.coAgentId) ? p.coAgentId : p.mainAgentId;
    } else {
        document.getElementById('recAgentContainer').classList.add('hidden');
        document.getElementById('recAgent').innerHTML = agentOpts;
        document.getElementById('recAgent').value = sessionId;
    }
    
    _recordEntries = [];
    document.getElementById('recordEntriesContainer').innerHTML = '';
    _addRecordEntry();

    const recordModal = document.getElementById('recordModal');
    if (recordModal) recordModal.classList.remove('hidden');

    const lModal = document.getElementById('ledgerModal');
    if (lModal) {
        lModal.classList.remove('hidden');
        lModal.classList.add('ledger-sheet-open');
    }
    document.body.style.overflow = 'hidden';
}

function _closeRecordModal() {
    const recordModal = document.getElementById('recordModal');
    if (recordModal) recordModal.classList.add('hidden');

    const lModal = document.getElementById('ledgerModal');
    if (lModal) {
        lModal.classList.remove('hidden');
        lModal.classList.add('ledger-sheet-open');
    }
    document.body.style.overflow = 'hidden';
}

function _addRecordEntry() {
    const idx = _recordEntries.length;
    _recordEntries.push({ idx });

    const container = document.getElementById('recordEntriesContainer');
    const div = document.createElement('div');
    div.id = `record-entry-${idx}`;
    div.className = 'record-entry bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3 relative';

    div.innerHTML = `
        ${idx > 0 ? `<button type="button" onclick="removeRecordEntry(${idx})" class="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-red-100 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition text-xs font-bold shrink-0">✕</button>` : ''}
        <div class="flex items-center gap-2">
            <span class="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Entry ${idx + 1}</span>
        </div>
        <select id="recType_${idx}" class="w-full px-3 py-2 bg-white border rounded-lg font-bold text-sm" onchange="handleEntryTypeChange(${idx})" required>
            <option value="">-- Record Type --</option>
            <option value="Sales">Sales (Billed/Invoice)</option>
            <option value="Payment">Payment (Cash Received)</option>
            <option value="Expense">Expense</option>
            <option value="Deduction">Deduction</option>
            <option value="Abono">Abono</option>
        </select>
        <input type="text" id="recDesc_${idx}" class="w-full px-3 py-2 bg-white border rounded-lg text-sm" placeholder="Description" required>
        <input type="number" id="recAmt_${idx}" class="w-full px-3 py-2 bg-white border rounded-lg text-base font-bold" placeholder="Amount (PHP)" step="0.01" required>
        <div id="abonoSection_${idx}" class="hidden bg-emerald-50 border border-emerald-200 p-3 rounded-lg">
            <label class="flex items-center gap-2 text-sm font-bold text-emerald-700">
                <input type="checkbox" id="recIsAbono_${idx}" class="w-4 h-4 rounded" onchange="toggleAbonoInput(${idx})"> Include Agent Abono?
            </label>
            <div id="abonoAmtContainer_${idx}" class="hidden mt-2">
                <input type="number" id="recAbonoAmt_${idx}" class="w-full px-3 py-2 border rounded-lg font-bold text-sm" placeholder="Abono Amount" step="0.01">
            </div>
        </div>
        <div id="recImageContainer_${idx}" class="p-3 border-2 border-dashed border-gray-200 rounded-lg bg-white text-center">
            <label class="block text-xs font-bold text-gray-600 mb-2">Receipt (Optional)</label>
            <input type="file" id="recFile_${idx}" accept="image/*" class="w-full text-xs text-gray-500 file:mr-2 file:py-1.5 file:px-3 file:rounded file:border-0 file:bg-gray-200">
        </div>`;

    container.appendChild(div);
    _renumberEntries();
}

function removeRecordEntry(idx) {
    const el = document.getElementById(`record-entry-${idx}`);
    if (el) el.remove();
    _recordEntries = _recordEntries.filter(e => e.idx !== idx);
    _renumberEntries();
}

function _renumberEntries() {
    document.querySelectorAll('.record-entry').forEach((el, i) => {
        const label = el.querySelector('[id^="recType_"]')?.closest('.record-entry')?.querySelector('.text-indigo-400');
        if (label) label.innerText = `Entry ${i + 1}`;
    });
}

function handleEntryTypeChange(idx) {
    const type = document.getElementById(`recType_${idx}`)?.value;
    if (!type) return;
    const abonoSection = document.getElementById(`abonoSection_${idx}`);
    if (type === 'Expense') {
        abonoSection?.classList.remove('hidden');
    } else {
        abonoSection?.classList.add('hidden');
        const cb = document.getElementById(`recIsAbono_${idx}`);
        if (cb) cb.checked = false;
        toggleAbonoInput(idx);
    }
}

function handleRecordTypeChange() {
    handleEntryTypeChange(0);
}

function toggleAbonoInput(idx) {
    const isChecked = document.getElementById(`recIsAbono_${idx}`)?.checked;
    const container = document.getElementById(`abonoAmtContainer_${idx}`);
    const input = document.getElementById(`recAbonoAmt_${idx}`);
    if (isChecked) {
        container?.classList.remove('hidden');
        if (input) input.required = true;
    } else {
        container?.classList.add('hidden');
        if (input) { input.required = false; input.value = ""; }
    }
}


// ==========================================
// RECORD FORM SUBMIT — MULTI-ENTRY
// ==========================================
document.getElementById('recordForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('recSubmitBtn');
    btn.innerText = "Saving..."; btn.disabled = true;

    const agentSel = document.getElementById('recAgent');
    const targetAgentId = agentSel.value;
    const targetAgentName = agentSel.options[agentSel.selectedIndex]?.getAttribute('data-name') || agentSel.options[agentSel.selectedIndex]?.text || sessionName;

    const entryEls = document.querySelectorAll('.record-entry');
    let allSuccess = true;
    let errorMsg = '';

    // Collect every entry first, then save them in ONE request so they are stored all-or-nothing.
    const entries = [];
    for (const entryEl of entryEls) {
        const idxMatch = entryEl.id.match(/record-entry-(\d+)/);
        if (!idxMatch) continue;
        const idx = idxMatch[1];

        const type = document.getElementById(`recType_${idx}`)?.value;
        const desc = document.getElementById(`recDesc_${idx}`)?.value;
        const amt = document.getElementById(`recAmt_${idx}`)?.value;

        if (!type || !desc || !amt) continue;

        const file = document.getElementById(`recFile_${idx}`)?.files[0];
        let fileData = null;
        if (file) fileData = await compressImageToWebP(file);

        entries.push({
            type,
            description: desc,
            amount: amt,
            image: fileData,
            isAbono: document.getElementById(`recIsAbono_${idx}`)?.checked || false,
            abonoAmount: document.getElementById(`recAbonoAmt_${idx}`)?.value || ''
        });
    }

    if (entries.length === 0) {
        allSuccess = false;
        errorMsg = 'Please fill in at least one complete entry.';
    } else {
        const res = await apiCall("addLedgerEntries", {
            projectId: currentProject.id,
            projectName: currentProject.name,
            agentName: targetAgentName,
            agentId: targetAgentId,
            entries
        });
        if (!res.success) {
            allSuccess = false;
            errorMsg = res.message || 'Unknown error';
        }
    }

    btn.innerText = "Save Records"; btn.disabled = false;

    if (allSuccess) {
        _closeRecordModal();
        document.getElementById('ledgerBody').innerHTML = '<tr><td colspan="3" class="p-4"><div class="skeleton h-4 w-full mb-2"></div><div class="skeleton h-4 w-full"></div></td></tr>';
        document.getElementById('cashBody').innerHTML = '<tr><td colspan="3" class="p-4"><div class="skeleton h-4 w-full"></div></td></tr>';
        await fetchAndRefreshLedger(currentProject.name);
        if (typeof fetchAndRenderDashboard === 'function') fetchAndRenderDashboard();
    } else {
        toast("Error: " + errorMsg);
    }
});


window.handleRecordTypeChange = handleRecordTypeChange;
window.handleEntryTypeChange = handleEntryTypeChange;
window.toggleAbonoInput = toggleAbonoInput;
window.addRecordEntry = _addRecordEntry;
window.removeRecordEntry = removeRecordEntry;
