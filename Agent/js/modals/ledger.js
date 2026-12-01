// ==========================================================
// MODALS/LEDGER.JS
// Markup for: recordModal, subLedgerModal
// Ledger helpers: record form (multi-entry) and agent detail list.
// Registered into AppComponents; mounted by js/components-mount.js.
// ==========================================================

AppComponents.register('ledger', `
            <div id="recordModal" class="hidden fixed inset-0 bg-gray-50 z-[1002] flex flex-col h-full w-full">
                <header class="bg-white border-b border-gray-200 px-3 py-3 flex items-center gap-3 sticky top-0 shadow-sm z-10">
                    <button onclick="_closeRecordModal()" class="p-1.5 rounded-full hover:bg-gray-100"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg></button>
                    <h2 class="text-lg font-bold text-gray-900">Submit Record</h2>
                </header>
                <div class="flex-1 overflow-y-auto p-4">
                    <div class="max-w-xl mx-auto">
                        <p id="recProjName" class="text-sm font-bold text-indigo-600 mb-4 truncate bg-indigo-50 p-2.5 rounded-lg border border-indigo-100"></p>
                        <form id="recordForm" class="space-y-3.5">
                            <div id="recAgentContainer" class="hidden">
                                <label class="block text-xs font-bold mb-1 text-gray-600">Record Owner:</label>
                                <select id="recAgent" class="w-full px-3 py-2 bg-white border rounded-lg font-bold text-sm"></select>
                            </div>
                            <div id="recordEntriesContainer" class="space-y-4"></div>
                            <button type="button" onclick="addRecordEntry()" class="w-full py-2.5 border-2 border-dashed border-indigo-200 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 font-bold rounded-xl text-sm transition flex items-center justify-center gap-2">
                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 4v16m8-8H4"></path></svg>
                                Add Another Entry
                            </button>
                            <button type="submit" id="recSubmitBtn" class="w-full bg-indigo-600 text-white font-bold py-2.5 rounded-lg mt-2 text-sm shadow-md hover:bg-indigo-700 transition">Save Records</button>
                        </form>
                    </div>
                </div>
            </div>
            <div id="subLedgerModal" class="hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-[1005] flex items-center justify-center p-3">
                <div class="bg-white rounded-xl p-5 w-full max-w-sm shadow-2xl flex flex-col max-h-[80vh]">
                    <h2 id="subLedgerTitle" class="text-lg font-bold text-gray-900">Details</h2>
                    <p id="subLedgerSubtitle" class="text-xs text-gray-500 mb-3"></p>
                    <div class="flex-1 overflow-y-auto bg-gray-50 rounded-lg border mb-4">
                        <table class="w-full text-left border-collapse text-xs">
                            <thead class="border-b text-gray-500 uppercase"><tr><th class="px-2 py-2">Date</th><th class="px-2 py-2 w-1/2">Desc</th><th class="px-2 py-2 text-right">Amt</th></tr></thead>
                            <tbody id="subLedgerBody" class="divide-y divide-gray-200"></tbody>
                        </table>
                    </div>
                    <button class="w-full bg-gray-100 font-bold py-2 rounded-lg text-sm" onclick="closeFSModal('subLedgerModal')">Back</button>
                </div>
            </div>
`);
