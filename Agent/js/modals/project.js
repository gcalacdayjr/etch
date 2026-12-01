// ==========================================================
// MODALS/PROJECT.JS
// Markup for: editProjectCustomerModal, newProjectModal, invoiceDetailsModal
// Projects: new project, change project customer, delivery/invoice details.
// Registered into AppComponents; mounted by js/components-mount.js.
// ==========================================================

AppComponents.register('project', `
            <!-- EDIT PROJECT CUSTOMER MODAL (ADMIN ONLY) -->
            <div id="editProjectCustomerModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1003] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                    <header class="bg-gray-50 border-b border-gray-200 px-4 py-3 flex justify-between items-center">
                        <h2 class="font-bold text-gray-900">Edit Project Customer</h2>
                        <button onclick="closeFSModal('editProjectCustomerModal')">
                            <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                        </button>
                    </header>
                    <form id="editProjectCustomerForm" class="p-4 space-y-3" onsubmit="window.saveProjectCustomer(event)">
                        <input type="hidden" id="editProjId">
                        <div>
                            <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Select Customer</label>
                            <select id="editProjCustSelect" class="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 outline-none focus:ring-2 focus:ring-indigo-500" required>
                                <option value="">-- Select Customer --</option>
                            </select>
                        </div>
                        <div class="flex gap-2 pt-1">
                            <button type="button" class="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2 rounded-lg text-sm transition" onclick="closeFSModal('editProjectCustomerModal')">Cancel</button>
                            <button type="submit" class="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-lg text-sm transition shadow-md">Save Changes</button>
                        </div>
                    </form>
                </div>
            </div>
            <div id="newProjectModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1001] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                    <header class="bg-gray-50 border-b border-gray-200 px-4 py-3 flex items-center justify-between">
                        <h2 class="text-base font-bold text-gray-900">Create New Project</h2>
                        <button onclick="closeFSModal('newProjectModal')" class="text-gray-400"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                    </header>
                    <form id="newProjectForm" class="p-4 space-y-3">
                        <div><label class="block text-xs font-bold text-gray-700 mb-1">Project Name <span class="text-red-500">*</span></label><input type="text" id="newProjName" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none" required></div>
                        <div id="newProjCustomerContainer">
                            <label class="block text-xs font-bold text-gray-700 mb-1">Link Customer <span class="text-red-500">*</span></label>
                            <select id="newProjCustomer" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none" required>
                                <option value="">-- Select Customer --</option>
                            </select>
                        </div>
                        <div id="newProjQuotationContainer">
                            <label class="block text-xs font-bold text-gray-700 mb-1">Link Quotation (Optional)</label>
                            <select id="newProjQuotation" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none">
                                <option value="">-- Select Approved Quotation --</option>
                            </select>
                        </div>
                        <div id="newProjAgentContainer" class="hidden"><label class="block text-xs font-bold text-gray-700 mb-1">Main Agent</label><select id="newProjMainAgent" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none"></select></div>
                        <div><label class="block text-xs font-bold text-gray-700 mb-1">Co Agent (Optional)</label><select id="newProjCoAgent" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none"><option value="">None (1 Agent Only)</option></select></div>
                        <div class="flex gap-2 pt-2">
                            <button type="button" class="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2 rounded-lg transition text-sm" onclick="closeFSModal('newProjectModal')">Cancel</button>
                            <button type="submit" class="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-lg transition shadow-md text-sm">Deploy</button>
                        </div>
                    </form>
                </div>
            </div>
            <!-- NEW INVOICE DETAILS MODAL -->
            <div id="invoiceDetailsModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1005] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                    <header class="bg-indigo-50 border-b border-indigo-100 px-4 py-3 flex items-center justify-between">
                        <h2 class="text-base font-bold text-indigo-800">Delivery & Invoice Details</h2>
                        <button onclick="closeFSModal('invoiceDetailsModal'); document.getElementById('ledgerStatusSelect').value = currentProject.status || 'In Progress';" class="text-indigo-400"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                    </header>
                    <form id="invoiceDetailsForm" class="p-4 space-y-3" onsubmit="confirmDeliveryStatus(event)">
                        <input type="hidden" id="invProjName">
                        <div><label class="block text-xs font-bold text-gray-700 mb-1">Invoice Number</label><input type="text" id="invNumber" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none" required></div>
                        <div><label class="block text-xs font-bold text-gray-700 mb-1">Invoice Date</label><input type="date" id="invDate" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none" required></div>
                        <div><label class="block text-xs font-bold text-gray-700 mb-1">Due Date</label><input type="date" id="invDueDate" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none" required></div>
                        <div class="flex gap-2 pt-2">
                            <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-lg transition shadow-md text-sm">Save & Mark Delivered</button>
                        </div>
                    </form>
                </div>
            </div>
`);
