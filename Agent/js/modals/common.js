// ==========================================================
// MODALS/COMMON.JS
// Markup for: pdfModal, deleteModal, imageModal
// Shared small windows: success notice, delete confirmation, photo viewer.
// Registered into AppComponents; mounted by js/components-mount.js.
// ==========================================================

AppComponents.register('common', `
            <div id="pdfModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1050] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl p-6 w-full max-w-xs text-center shadow-2xl">
                    <svg class="w-12 h-12 text-emerald-500 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    <h2 id="modalTitle" class="text-lg font-black text-gray-800 mb-1">Success!</h2>
                    <p id="modalBody" class="text-gray-500 text-xs mb-4">Document saved to Database.</p>
                    <div id="postGenActions" class="hidden">
                        <button class="w-full bg-gray-100 font-bold py-2 rounded-lg text-sm" onclick="closeFSModal('pdfModal'); navigateTo('/quotations');">View in My Quotations</button>
                    </div>
                </div>
            </div>
            <div id="deleteModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1100] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl p-6 w-full max-w-xs text-center shadow-2xl">
                    <svg class="w-10 h-10 text-red-500 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                    <h2 class="text-base font-black text-red-600 mb-1">Delete?</h2>
                    <form id="deleteForm" class="space-y-3 mt-2">
                        <input type="password" id="delPass" class="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Password" required>
                        <input type="hidden" id="delQNum">
                        <button type="submit" class="w-full bg-red-600 text-white font-bold py-2 rounded-lg text-sm">Confirm</button>
                    </form>
                    <button class="w-full mt-2 bg-gray-100 text-gray-700 font-bold py-2 rounded-lg text-sm" onclick="closeFSModal('deleteModal')">Cancel</button>
                </div>
            </div>
            <div id="imageModal" class="hidden fixed inset-0 bg-black/90 backdrop-blur-md z-[1020] flex flex-col items-center justify-center p-4">
                <img id="modalImageSrc" src="" class="max-w-full max-h-[75vh] rounded shadow-2xl object-contain mb-4">
                <button class="bg-white/20 text-white font-bold py-2 px-6 rounded-full border border-white/30 text-sm" onclick="closeFSModal('imageModal')">Close</button>
            </div>
`);
