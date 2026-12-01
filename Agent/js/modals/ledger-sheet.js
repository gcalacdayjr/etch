// ==========================================================
// MODALS/LEDGER-SHEET.JS
// Markup for: ledgerBackdrop, ledgerModal (the project ledger screen), ledgerBottomNav (Prev / + / Next bar).
// Behaviour: js/ledger.js, js/ledger-calc.js, js/ledger-records.js.
// Registered into AppComponents; mounted by js/components-mount.js.
// ==========================================================

AppComponents.register('ledger-sheet', `
    <div id="ledgerBackdrop" class="hidden fixed inset-0 bg-gray-900/60 backdrop-blur-sm z-[999]" onclick="closeLedgerModal()"></div>

    <div id="ledgerModal" class="hidden fixed inset-0 bg-white z-[1000] flex flex-col shadow-2xl h-full w-full">
        <div class="bg-white border-b border-gray-100 px-3 pt-3 pb-3 sticky top-0 z-20 shadow-sm">
            <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                    <button onclick="closeLedgerModal()" class="shrink-0 p-1.5 rounded-full hover:bg-gray-100 text-gray-600 transition">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                    </button>
                    <h2 id="mProjName" class="text-sm sm:text-base font-bold truncate text-gray-900">Project Name</h2>
                </div>
                <button onclick="toggleAmountVisibility()" class="shrink-0 p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition" title="Hide/Show Amounts">
                    <svg class="privacy-eye-icon w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                    <svg class="privacy-eye-off-icon w-4 h-4 hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path></svg>
                </button>
            </div>
        </div>

        <div class="flex-1 overflow-y-auto w-full p-3 sm:p-5 bg-gray-50">
            <div class="max-w-3xl mx-auto w-full pb-28">
                <div class="flex bg-gray-200 p-1 rounded-lg mb-4 shadow-inner max-w-sm mx-auto">
                    <button id="btn-profit" class="tab-btn active flex-1 py-1.5 text-xs font-bold text-gray-500 rounded transition" onclick="switchLedgerTab('profit')">Profit</button>
                    <button id="btn-cash"   class="tab-btn flex-1 py-1.5 text-xs font-bold text-gray-500 rounded transition" onclick="switchLedgerTab('cash')">Cash Flow</button>
                </div>
                <div id="view-profit" class="tab-content active space-y-4">
                    <div class="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                        <div class="hero-card bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-4">
                            <p id="ledgerNetProfitLabel" class="text-[11px] font-bold text-emerald-50 uppercase tracking-widest mb-1">Net Project Profit</p>
                            <h2 id="topNetProfit" class="text-3xl font-black truncate">₱0.00</h2>
                        </div>
                        <div class="p-3 flex gap-3 items-start">
                        <div class="relative shrink-0 w-20 h-20 sm:w-24 sm:h-24">
                            <img id="ledgerThumbImg" src="" class="w-full h-full object-cover rounded-lg border border-gray-200 shadow-sm cursor-pointer hover:opacity-90 transition" onclick="openFSModal('imageModal'); document.getElementById('modalImageSrc').src=this.src" title="View image">
                            <button id="ledgerThumbUploadBtn" onclick="triggerLedgerThumbUpload()" class="hidden absolute bottom-0.5 right-0.5 bg-white/90 p-1 rounded-md hover:bg-white shadow border border-gray-200 text-gray-600 transition" title="Change thumbnail">
                                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                            </button>
                        </div>
                        <div class="flex-1 flex flex-col gap-2 justify-center">
                            <div class="flex items-center gap-2">
                                <span class="text-xs font-bold text-gray-500 w-16 shrink-0">Status:</span>
                                <select id="ledgerStatusSelect" class="status-badge status-InProgress text-xs" onchange="toggleProjectStatus(this.value)">
                                    <option value="In Progress">In Progress</option>
                                    <option value="Delivered">Delivered</option>
                                    <option value="Completed">Completed</option>
                                </select>
                            </div>
                            <div class="flex items-center gap-2">
                                <span class="text-xs font-bold text-gray-500 w-16 shrink-0">Tax:</span>
                                <label class="flex items-center gap-1.5 cursor-pointer text-xs font-bold text-orange-700 bg-orange-50 px-2.5 py-1.5 rounded-md border border-orange-200 shadow-sm transition hover:bg-orange-100">
                                    <input type="checkbox" id="govDueCheck" class="w-3.5 h-3.5 rounded border-orange-300 text-orange-600 focus:ring-orange-500" onchange="toggleTaxPreference()"> Add 8% Tax
                                </label>
                            </div>
                        </div>
                    </div>
                    </div>
                    <div class="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                        <table class="w-full text-left border-collapse text-xs sm:text-sm">
                            <thead><tr class="bg-gray-50 border-b uppercase text-gray-500"><th class="px-3 py-2 font-bold whitespace-nowrap">Date</th><th class="px-3 py-2 font-bold w-1/2">Description</th><th class="px-3 py-2 font-bold text-right whitespace-nowrap">Amount</th></tr></thead>
                            <tbody id="ledgerBody" class="divide-y divide-gray-100"></tbody>
                        </table>
                    </div>
                    <div id="shareDisplay" class="grid grid-cols-1 md:grid-cols-2 gap-3"></div>
                </div>
                <div id="view-cash" class="tab-content space-y-4">
                    <div class="grid grid-cols-2 bg-white rounded-2xl shadow-sm border border-gray-200 divide-x divide-gray-100 overflow-hidden">
                        <div class="p-4 text-center"><p class="text-[10px] font-bold text-gray-400 uppercase mb-1">Cash Balance</p><h2 id="totalCashBal" class="text-xl sm:text-2xl font-black text-indigo-600">₱0.00</h2></div>
                        <div class="p-4 text-center"><p class="text-[10px] font-bold text-gray-400 uppercase mb-1">Unpaid Balance</p><h2 id="unpaidBal" class="text-xl sm:text-2xl font-black text-orange-600">₱0.00</h2></div>
                    </div>
                    <div class="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                        <table class="w-full text-left border-collapse text-xs sm:text-sm">
                            <thead><tr class="bg-gray-50 border-b uppercase text-gray-500"><th class="px-3 py-2 font-bold whitespace-nowrap">Date</th><th class="px-3 py-2 font-bold w-1/2">Description</th><th class="px-3 py-2 font-bold text-right whitespace-nowrap">Amount</th></tr></thead>
                            <tbody id="cashBody" class="divide-y divide-gray-100"></tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <div id="ledgerBottomNav" class="hidden fixed bottom-0 left-1/2 -translate-x-1/2 z-[1001] w-full max-w-md">
        <span id="ledgerNavCounter" class="empty:hidden absolute -top-9 left-4 bg-white/95 border border-gray-200 text-gray-500 text-[11px] font-bold rounded-full px-2.5 py-1 shadow-sm"></span>
        <nav class="dock-nav relative flex items-center justify-between bg-white/90 backdrop-blur-xl px-4 rounded-t-[1.75rem] border-t border-x border-gray-200/80 shadow-[0_-6px_24px_rgba(16,24,40,0.08)] w-full" aria-label="Project navigation">
            <button id="ledgerNavPrev" onclick="LedgerNav.navigate(-1)" class="flex-1 flex flex-col justify-center items-center gap-0.5 rounded-2xl h-14 text-gray-500 hover:bg-gray-100 transition text-[11px] font-semibold" title="Previous project" aria-label="Previous project">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"></path></svg>
                <span>Prev</span>
            </button>
            <div class="shrink-0 mx-3 relative" style="width: 64px; height: 56px;">
                <button id="ledgerFAB" aria-label="Add record" title="Add record"
                    class="fab-btn bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-[0_8px_24px_rgba(79,70,229,0.45)] border-4 border-white focus:outline-none transition-transform active:scale-95"
                    style="position:absolute; left:0; top:-26px; width: 64px; height: 64px; display: flex; align-items: center; justify-content: center;">
                    <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4"></path></svg>
                </button>
            </div>
            <button id="ledgerNavNext" onclick="LedgerNav.navigate(1)" class="flex-1 flex flex-col justify-center items-center gap-0.5 rounded-2xl h-14 text-gray-500 hover:bg-gray-100 transition text-[11px] font-semibold" title="Next project" aria-label="Next project">
                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
                <span>Next</span>
            </button>
        </nav>
    </div>
`);
