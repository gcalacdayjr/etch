// ==========================================================
// MODALS/CUSTOMER.JS
// Markup for: manageCustomersModal, saveCustomerModal
// Customers: customer database list and add/edit sheet.
// Registered into AppComponents; mounted by js/components-mount.js.
// ==========================================================

AppComponents.register('customer', `
            <div id="manageCustomersModal" class="hidden fixed inset-0 bg-gray-50 z-[1002] flex flex-col h-full w-full">
                <header class="bg-white border-b border-gray-200 px-3 py-3 flex items-center justify-between sticky top-0 shadow-sm z-10">
                    <div class="flex items-center gap-3">
                        <button onclick="closeFSModal('manageCustomersModal')" class="p-1.5 rounded-full hover:bg-gray-100">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                        </button>
                        <h2 class="text-lg font-bold text-gray-900">Customer Database</h2>
                    </div>
                    <button onclick="CustomerManager.openAddCustomerModal()"
                        class="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition shadow-sm flex items-center gap-1">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4"></path></svg>
                        Add New
                    </button>
                </header>
                <div class="p-3 bg-white border-b border-gray-100">
                    <div class="relative max-w-lg mx-auto">
                        <svg class="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                        <input type="text" id="customerManageSearch" class="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Search by name or address...">
                    </div>
                </div>
                <div class="flex-1 overflow-y-auto">
                    <div class="max-w-2xl mx-auto w-full">
                        <table class="w-full text-left border-collapse text-sm">
                            <thead class="sticky top-0 bg-gray-50 border-b border-gray-200 z-10">
                                <tr class="text-gray-500 uppercase text-xs">
                                    <th class="px-3 py-2.5">Customer</th>
                                    <th class="px-3 py-2.5">TIN</th>
                                    <th class="px-3 py-2.5 text-right w-20">Actions</th>
                                </tr>
                            </thead>
                            <tbody id="customerManageBody" class="divide-y divide-gray-100 text-gray-700"></tbody>
                        </table>
                    </div>
                </div>
            </div>
            <div id="saveCustomerModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1003] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                    <header class="bg-gray-50 border-b border-gray-200 px-4 py-3 flex justify-between items-center">
                        <h2 id="custModalTitle" class="font-bold text-gray-900">Add Customer</h2>
                        <button onclick="closeFSModal('saveCustomerModal')">
                            <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                        </button>
                    </header>
                    <form id="saveCustomerForm" class="p-4 space-y-3">
                        <input type="hidden" id="custSaveId">
                        <div>
                            <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Name <span class="text-red-400">*</span></label>
                            <input type="text" id="custSaveName" class="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Customer / Company Name" required>
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">TIN</label>
                            <input type="text" id="custSaveTIN" class="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 outline-none focus:ring-2 focus:ring-indigo-500" placeholder="TIN (Optional)">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Address <span class="text-red-400">*</span></label>
                            <input type="text" id="custSaveAddress" class="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Full Address" required>
                        </div>
                        <div class="flex gap-2 pt-1">
                            <button type="button" class="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2 rounded-lg text-sm transition" onclick="closeFSModal('saveCustomerModal')">Cancel</button>
                            <button type="submit" class="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-lg text-sm transition shadow-md">Save</button>
                        </div>
                    </form>
                </div>
            </div>
`);
