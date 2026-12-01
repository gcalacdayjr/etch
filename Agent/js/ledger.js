// ==========================================================
// LEDGER.JS
// Project ledger sheet: navigation between projects, open/close, status, tax and thumbnail.
// Calculation + payout cards: ledger-calc.js. Record form: ledger-records.js. Statement list: soa.js.
// ==========================================================

// ==========================================
// LEDGER NAVIGATION (Arrow Keys)
// ==========================================
const LedgerNav = {
    currentIndex() {
        if (!currentProject || !allProjects) return -1;
        return allProjects.findIndex(p => p.name === currentProject.name);
    },

    navigate(dir) {
        const modal = document.getElementById('ledgerModal');
        if (!modal || modal.classList.contains('hidden')) return;
        const childOpen = document.querySelector(
            '#recordModal:not(.hidden), #subLedgerModal:not(.hidden), #imageModal:not(.hidden)'
        );
        if (childOpen) return;

        const idx = this.currentIndex();
        if (idx === -1) return;
        const next = idx + dir;
        if (next < 0 || next >= allProjects.length) return;

        const nextProject = allProjects[next];
        navigateTo('/ledger/' + encodeURIComponent(nextProject.name));
    },

    hide() {
        const modal = document.getElementById('ledgerModal');
        if (modal) {
            modal.classList.remove('ledger-sheet-open');
            setTimeout(() => modal.classList.add('hidden'), 320);
        }
        document.getElementById('ledgerBottomNav')?.classList.add('hidden');
        document.getElementById('ledgerBackdrop')?.classList.add('hidden');
        document.body.style.overflow = '';
    },

    _updateNavButtons() {
        const idx = this.currentIndex();
        const prevBtn = document.getElementById('ledgerNavPrev');
        const nextBtn = document.getElementById('ledgerNavNext');
        const counter = document.getElementById('ledgerNavCounter');
        if (!prevBtn || !nextBtn) return;
        prevBtn.classList.toggle('opacity-30', idx <= 0);
        prevBtn.disabled = (idx <= 0);
        nextBtn.classList.toggle('opacity-30', idx >= allProjects.length - 1);
        nextBtn.disabled = (idx >= allProjects.length - 1);
        if (counter) counter.innerText = allProjects.length > 1 ? `${idx + 1} / ${allProjects.length}` : '';
    },

    initListeners() {
        document.addEventListener('keydown', (e) => {
            const modal = document.getElementById('ledgerModal');
            if (!modal || modal.classList.contains('hidden')) return;
            const childOpen = document.querySelector(
                '#recordModal:not(.hidden), #subLedgerModal:not(.hidden), #imageModal:not(.hidden)'
            );
            if (childOpen) return;
            if (e.key === 'ArrowLeft') this.navigate(-1);
            if (e.key === 'ArrowRight') this.navigate(1);
        });
    }
};

// ==========================================
// CORE LEDGER FUNCTIONS
// ==========================================

function switchLedgerTab(tabName) {
    document.querySelectorAll('#ledgerModal .tab-btn').forEach(btn => btn.classList.remove('active', 'bg-white', 'text-indigo-600', 'shadow-sm'));
    document.querySelectorAll('#ledgerModal .tab-content').forEach(content => content.classList.remove('active'));
    document.getElementById('btn-' + tabName).classList.add('active', 'bg-white', 'text-indigo-600', 'shadow-sm');
    document.getElementById('view-' + tabName).classList.add('active');
}

async function openLedger(pName) {
    document.getElementById('mProjName').innerText = pName;
    switchLedgerTab('profit');

    document.getElementById('topNetProfit').innerHTML = '<div class="skeleton h-8 w-32 mx-auto rounded"></div>';
    document.getElementById('totalCashBal').innerHTML = '<div class="skeleton h-6 w-24 mx-auto rounded"></div>';
    document.getElementById('unpaidBal').innerHTML = '<div class="skeleton h-6 w-24 mx-auto rounded"></div>';
    document.getElementById('ledgerBody').innerHTML = '<tr><td colspan="3" class="p-4"><div class="skeleton h-4 w-full mb-2"></div><div class="skeleton h-4 w-3/4"></div></td></tr>';
    document.getElementById('shareDisplay').innerHTML = '<div class="skeleton h-24 w-full mt-3 rounded-xl col-span-1 md:col-span-2"></div>';
    document.getElementById('cashBody').innerHTML = '<tr><td colspan="3" class="p-4"><div class="skeleton h-4 w-full"></div></td></tr>';
    document.getElementById('ledgerThumbImg').src = typeof sessionFallbackThumb !== 'undefined' ? sessionFallbackThumb : '';
    document.getElementById('ledgerThumbUploadBtn').classList.add('hidden');

    const backdrop = document.getElementById('ledgerBackdrop');
    if (backdrop) {
        backdrop.classList.remove('hidden');
    }

    const modal = document.getElementById('ledgerModal');
    if (modal) {
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                modal.classList.add('ledger-sheet-open');
            });
        });
    }

    document.getElementById('ledgerBottomNav')?.classList.remove('hidden');
    LedgerNav._updateNavButtons();
    await fetchAndRefreshLedger(pName);
}

function closeLedgerModal() {
    LedgerNav.hide();
    navigateTo('/dashboard');
}

async function fetchAndRefreshLedger(projectName) {
    const res = await apiCall("getProjectLedger", { projectName });
    if (res.success) {
        currentProject = res.data;
        document.getElementById('govDueCheck').checked = (currentProject.is_taxable !== 0);

        const statusSel = document.getElementById('ledgerStatusSelect');
        const dbStatus = currentProject.status || 'In Progress';
        statusSel.value = dbStatus;
        statusSel.className = 'status-badge status-' + dbStatus.replace(/\s+/g, '');

        const thumbUrl = currentProject.thumbnail_url ? formatImageUrl(currentProject.thumbnail_url) : sessionFallbackThumb;
        const thumbImg = document.getElementById('ledgerThumbImg');
        thumbImg.src = thumbUrl;
        thumbImg.onerror = function() { this.src = sessionFallbackThumb; this.onerror = null; };

        const canUpload = (sessionRole === 'Superuser' || sessionId === currentProject.mainAgentId || sessionId === currentProject.coAgentId);
        document.getElementById('ledgerThumbUploadBtn').classList.toggle('hidden', !canUpload);

        document.getElementById('mProjName').innerText = currentProject.name;
        LedgerNav._updateNavButtons();

        refreshLedgerCalculation();
    } else {
        toast("Error loading ledger details.");
    }
}

async function toggleTaxPreference() {
    const isTaxable = document.getElementById('govDueCheck').checked;
    const res = await apiCall("toggleProjectTax", { projectName: currentProject.name, isTaxable });
    if (res.success) {
        currentProject.is_taxable = isTaxable ? 1 : 0;
        const pIndex = allProjects.findIndex(p => p.name === currentProject.name);
        if (pIndex > -1) allProjects[pIndex].is_taxable = currentProject.is_taxable;
        refreshLedgerCalculation();
        if (typeof fetchAndRenderDashboard === 'function') fetchAndRenderDashboard();
    } else {
        toast("Failed to save tax preference.");
        document.getElementById('govDueCheck').checked = !isTaxable;
    }
}

async function toggleProjectStatus(newStatus) {
    if (newStatus === 'Delivered') {
        document.getElementById('invProjName').value = currentProject.name;
        openFSModal('invoiceDetailsModal');
        // Reset the select element until confirmed
        document.getElementById('ledgerStatusSelect').value = currentProject.status || 'In Progress';
        return;
    }

    const sel = document.getElementById('ledgerStatusSelect');
    sel.className = 'status-badge status-' + newStatus.replace(/\s+/g, '');
    const res = await apiCall("updateProjectStatus", { projectName: currentProject.name, status: newStatus });
    if (res.success) {
        currentProject.status = newStatus;
        const pIndex = allProjects.findIndex(p => p.name === currentProject.name);
        if (pIndex > -1) allProjects[pIndex].status = newStatus;
        if (typeof fetchAndRenderDashboard === 'function') fetchAndRenderDashboard();
    } else {
        toast("Failed to update status.");
        sel.value = currentProject.status;
        sel.className = 'status-badge status-' + (currentProject.status || 'In Progress').replace(/\s+/g, '');
    }
}

async function confirmDeliveryStatus(e) {
    e.preventDefault();
    const invNum = document.getElementById('invNumber').value;
    const invDate = document.getElementById('invDate').value;
    const dueDate = document.getElementById('invDueDate').value;
    const pName = document.getElementById('invProjName').value;

    const res = await apiCall("updateProjectStatus", {
        projectName: pName,
        status: 'Delivered',
        invoiceNumber: invNum,
        invoiceDate: invDate,
        dueDate: dueDate
    });

    if (res.success) {
        currentProject.status = 'Delivered';
        const pIndex = allProjects.findIndex(p => p.name === currentProject.name);
        if (pIndex > -1) allProjects[pIndex].status = 'Delivered';
        
        closeFSModal('invoiceDetailsModal');
        const sel = document.getElementById('ledgerStatusSelect');
        sel.value = 'Delivered';
        sel.className = 'status-badge status-Delivered';
        
        if (typeof fetchAndRenderDashboard === 'function') fetchAndRenderDashboard();
    } else {
        toast("Error saving invoice details.");
    }
}

function triggerLedgerThumbUpload() {
    document.getElementById('ledgerThumbInput').click();
}

async function handleLedgerThumbUpload(event) {
    const file = event.target.files[0];
    if (!file || !currentProject) return;
    
    showLoading("Uploading...");
    const fileData = await compressImageToWebP(file);
    const res = await apiCall("updateThumbnail", {
        projectName: currentProject.name,
        fileData,
        callerId: sessionId,
        callerRole: sessionRole
    });
    
    hideLoading();
    document.getElementById('ledgerThumbInput').value = "";
    
    if (res.success) {
        const newUrl = formatImageUrl(res.thumbnailUrl);
        const thumbImg = document.getElementById('ledgerThumbImg');
        thumbImg.src = newUrl;
        thumbImg.onerror = function() { this.src = sessionFallbackThumb; this.onerror = null; };
        currentProject.thumbnail_url = res.thumbnailUrl;
        const pIndex = allProjects.findIndex(p => p.name === currentProject.name);
        if (pIndex > -1) allProjects[pIndex].thumbnail_url = res.thumbnailUrl;
        if (typeof fetchAndRenderDashboard === 'function') fetchAndRenderDashboard();
    } else {
        toast("Failed: " + (res.message || ""));
    }
}


document.addEventListener('DOMContentLoaded', () => LedgerNav.initListeners());
if (document.readyState !== 'loading') LedgerNav.initListeners();

window.openLedger = openLedger;
window.closeLedgerModal = closeLedgerModal;
window.switchLedgerTab = switchLedgerTab;
window.toggleTaxPreference = toggleTaxPreference;
window.toggleProjectStatus = toggleProjectStatus;
window.confirmDeliveryStatus = confirmDeliveryStatus;
window.triggerLedgerThumbUpload = triggerLedgerThumbUpload;
window.handleLedgerThumbUpload = handleLedgerThumbUpload;
