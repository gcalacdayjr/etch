// ==========================================================
// MODALS/FINANCE.JS
// Markup for: fixedCostListModal, fixedCostModal, dashFilterModal, grossRevModal, projExpModal
// Dashboard money windows: fixed costs, filters sheet, gross revenue and expense breakdowns.
// Registered into AppComponents; mounted by js/components-mount.js.
// ==========================================================

AppComponents.register('finance', `
            <div id="fixedCostListModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1001] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]">
                    <header class="bg-orange-50 border-b border-orange-100 px-4 py-3 flex items-center justify-between sticky top-0">
                        <h2 class="text-base font-bold text-orange-800 flex items-center gap-2"><svg class="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg> Global Fixed Costs</h2>
                        <div class="flex items-center gap-3">
                            <button onclick="openFSModal('fixedCostModal')" class="bg-orange-600 text-white hover:bg-orange-700 font-bold py-1.5 px-3 rounded-lg text-xs transition shadow-sm">+ Add Cost</button>
                            <button onclick="closeFSModal('fixedCostListModal')" class="text-orange-400 hover:text-orange-600 transition"><svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                        </div>
                    </header>
                    <div class="overflow-y-auto flex-1 p-4">
                        <table class="w-full text-left border-collapse text-sm">
                            <thead><tr class="border-b border-gray-200 text-gray-500 uppercase text-xs"><th class="px-2 py-2">Date</th><th class="px-2 py-2 w-1/2">Description</th><th class="px-2 py-2 text-right">Amount</th></tr></thead>
                            <tbody id="fixedCostsBody" class="divide-y divide-gray-100 text-gray-700"></tbody>
                        </table>
                    </div>
                </div>
            </div>
            <div id="fixedCostModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1002] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                    <header class="bg-orange-50 border-b border-orange-100 px-4 py-3 flex items-center justify-between">
                        <h2 class="text-base font-bold text-orange-800">Add Fixed Cost</h2>
                        <button onclick="closeFSModal('fixedCostModal')" class="text-orange-400"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                    </header>
                    <form id="fixedCostForm" class="p-4 space-y-3">
                        <input type="date" id="fcDate" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none" required>
                        <input type="text" id="fcDesc" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="Description (e.g. Shop Rent)" required>
                        <input type="number" id="fcAmt" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none font-bold" placeholder="Amount (PHP)" step="0.01" required>
                        <div class="flex gap-2 pt-2">
                            <button type="button" class="flex-1 bg-gray-100 font-bold py-2 rounded-lg text-sm" onclick="closeFSModal('fixedCostModal')">Cancel</button>
                            <button type="submit" id="fcSubmitBtn" class="flex-1 bg-orange-600 text-white font-bold py-2 rounded-lg text-sm">Save</button>
                        </div>
                    </form>
                </div>
            </div>
            <div id="dashFilterModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1001] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                    <header class="bg-gray-50 border-b border-gray-200 px-4 py-3 flex items-center justify-between">
                        <h2 class="text-base font-bold text-gray-900">Filters</h2>
                        <button onclick="closeFSModal('dashFilterModal')" class="text-gray-400" aria-label="Close filters" title="Close"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                    </header>
                    <div class="p-4 space-y-4">
                        <div>
                            <label for="dashCustomerFilter" class="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Customer</label>
                            <select id="dashCustomerFilter" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 outline-none" onchange="renderDashboardUI()"><option value="">All Customers</option></select>
                        </div>
                        <div>
                            <p class="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">Completion date</p>
                            <div class="grid grid-cols-2 gap-2">
                                <div class="min-w-0">
                                    <label for="dashStartDate" class="block text-xs text-gray-500 mb-1">From</label>
                                    <input type="date" id="dashStartDate" class="w-full min-w-0 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-semibold outline-none" onchange="renderDashboardUI()">
                                </div>
                                <div class="min-w-0">
                                    <label for="dashEndDate" class="block text-xs text-gray-500 mb-1">To</label>
                                    <input type="date" id="dashEndDate" class="w-full min-w-0 px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-semibold outline-none" onchange="renderDashboardUI()">
                                </div>
                            </div>
                        </div>
                        <div class="flex gap-2 pt-1">
                            <button type="button" onclick="clearDashFilters()" class="flex-1 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 font-bold rounded-lg text-sm transition" style="min-height: 44px;">Clear</button>
                            <button type="button" onclick="closeFSModal('dashFilterModal')" class="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-sm transition shadow-sm" style="min-height: 44px;">Done</button>
                        </div>
                    </div>
                </div>
            </div>
            <div id="grossRevModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1001] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]">
                    <header class="bg-emerald-50 border-b border-emerald-100 px-4 py-3 flex items-center justify-between sticky top-0">
                        <h2 class="text-base font-bold text-emerald-800 flex items-center gap-2">
                            <svg class="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                            Gross Revenue Breakdown
                        </h2>
                        <button onclick="closeFSModal('grossRevModal')" class="text-emerald-400 hover:text-emerald-600 transition"><svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                    </header>
                    <div class="overflow-y-auto flex-1 p-4">
                        <table class="w-full text-left border-collapse text-sm">
                            <thead><tr class="border-b border-gray-200 text-gray-500 uppercase text-xs"><th class="px-2 py-2 w-1/2">Project</th><th class="px-2 py-2 text-right">Sales</th></tr></thead>
                            <tbody id="grossRevBody" class="divide-y divide-gray-100 text-gray-700"></tbody>
                        </table>
                    </div>
                </div>
            </div>
            <div id="projExpModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1001] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]">
                    <header class="bg-red-50 border-b border-red-100 px-4 py-3 flex items-center justify-between sticky top-0">
                        <h2 class="text-base font-bold text-red-800 flex items-center gap-2">
                            <svg class="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
                            Project Expenses Breakdown
                        </h2>
                        <button onclick="closeFSModal('projExpModal')" class="text-red-400 hover:text-red-600 transition"><svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                    </header>
                    <div class="overflow-y-auto flex-1 p-4">
                        <table class="w-full text-left border-collapse text-sm">
                            <thead><tr class="border-b border-gray-200 text-gray-500 uppercase text-xs"><th class="px-2 py-2 w-2/5">Project</th><th class="px-2 py-2 text-right">Expenses</th><th class="px-2 py-2 text-right">Shares</th><th class="px-2 py-2 text-right">Tax (8%)</th><th class="px-2 py-2 text-right">Total</th></tr></thead>
                            <tbody id="projExpBody" class="divide-y divide-gray-100 text-gray-700"></tbody>
                        </table>
                    </div>
                </div>
            </div>
`);
