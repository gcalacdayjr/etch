// ==========================================================
// MODALS/INQUIRY.JS
// Markup for: the Inquiries tab screen (#inquiriesView, mounted after #quotationsView) and inquiryModal
// (full-screen detail of one website inquiry: contact actions, request, follow-up).
// Behaviour: js/inquiry-detail.js. Registered into AppComponents; mounted by js/components-mount.js.
// ==========================================================

AppComponents.register('inquiry', `
            <div id="inquiryModal" class="hidden fixed inset-0 bg-gray-50 z-[1002] flex flex-col h-full w-full">
                <header class="bg-white border-b border-gray-200 px-3 py-3 flex items-center gap-3 sticky top-0 shadow-sm z-10">
                    <button onclick="closeFSModal('inquiryModal')" class="p-1.5 rounded-full hover:bg-gray-100" aria-label="Back to inquiries" title="Back">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                    </button>
                    <div class="min-w-0 flex-1">
                        <h2 id="inqTitle" class="text-lg font-bold text-gray-900 truncate"></h2>
                        <p id="inqRef" class="text-xs font-bold text-indigo-400"></p>
                    </div>
                    <span id="inqStatusBadge" class="status-badge"></span>
                </header>
                <div class="flex-1 overflow-y-auto p-4">
                    <div class="max-w-xl mx-auto space-y-4 pb-6">
                        <section class="bg-white rounded-xl shadow-sm border border-gray-200 p-4" aria-labelledby="inqContactH">
                            <h3 id="inqContactH" class="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-2">Customer</h3>
                            <p id="inqCompany" class="text-sm text-gray-600 mb-3"></p>
                            <div class="grid grid-cols-3 gap-2 mb-3">
                                <a id="inqCall" class="inq-action" href="#">Call</a>
                                <a id="inqText" class="inq-action" href="#">Text</a>
                                <a id="inqEmail" class="inq-action" href="#">Email</a>
                            </div>
                            <p class="text-sm text-gray-800 break-words"><span id="inqPhone"></span></p>
                            <p class="text-sm text-gray-800 break-words"><span id="inqMail"></span></p>
                        </section>
                        <section class="bg-white rounded-xl shadow-sm border border-gray-200 p-4" aria-labelledby="inqRequestH">
                            <h3 id="inqRequestH" class="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-2">Request</h3>
                            <dl id="inqDetails" class="text-sm space-y-2"></dl>
                            <button id="inqPhotoBtn" type="button" class="hidden mt-3 w-full text-left" aria-label="View the reference picture">
                                <img id="inqPhoto" alt="Reference picture from the customer" class="w-full max-h-64 object-contain rounded-lg border border-gray-200 bg-gray-50">
                            </button>
                        </section>
                        <section class="bg-white rounded-xl shadow-sm border border-gray-200 p-4" aria-labelledby="inqFollowH">
                            <h3 id="inqFollowH" class="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-2">Follow-up</h3>
                            <div class="flex items-center justify-between gap-2 mb-3">
                                <p class="text-sm text-gray-600 min-w-0">Assigned to: <b id="inqAssigned" class="text-gray-900"></b></p>
                                <button id="inqClaim" type="button" class="hidden shrink-0 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-sm" style="min-height: 44px;">Claim</button>
                                <select id="inqAssign" class="hidden shrink-0 max-w-[10rem] px-2 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm" aria-label="Assign to"></select>
                            </div>
                            <p class="text-xs font-bold text-gray-500 mb-1">Status</p>
                            <div id="inqStatusChips" class="flex flex-wrap gap-2 mb-1" role="group" aria-label="Status"></div>
                            <p id="inqLockNote" class="hidden text-xs text-amber-700 mb-3">Claim this inquiry to change its status or notes.</p>
                            <label for="inqNotes" class="block text-xs font-bold text-gray-500 mt-3 mb-1">Internal notes (customers never see these)</label>
                            <textarea id="inqNotes" rows="4" maxlength="2000" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none text-sm"></textarea>
                            <button id="inqSaveNotes" type="button" class="mt-2 px-4 bg-gray-800 hover:bg-black text-white font-bold rounded-lg text-sm" style="min-height: 44px;">Save notes</button>
                            <p id="inqQuoteLink" class="hidden mt-3 text-sm text-gray-600">Quotation: <b id="inqQuoteNo" class="text-indigo-600"></b></p>
                        </section>
                    </div>
                </div>
                <div class="shrink-0 bg-white border-t border-gray-200 p-3" style="padding-bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px));">
                    <button id="inqCreateQuote" type="button" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md" style="min-height: 48px;">Create quotation</button>
                </div>
            </div>
`);

AppComponents.registerView('inquiries', `
                <div id="inquiriesView" class="app-view hidden">
                    <div class="flex items-center gap-2 mb-3">
                        <div class="relative flex-1">
                            <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none"><svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg></div>
                            <label for="inquirySearch" class="sr-only">Search inquiries</label>
                            <input type="search" id="inquirySearch" class="w-full pl-10 pr-3 py-2 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none text-sm" placeholder="Search name, phone, product or INQ-..." autocomplete="off">
                        </div>
                        <button id="inquiryRefresh" type="button" class="shrink-0 p-2 rounded-lg bg-white border border-gray-200 text-gray-500 hover:text-indigo-600" aria-label="Refresh" title="Refresh">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>
                        </button>
                    </div>
                    <div id="inquiryTabs" class="flex bg-gray-200/70 p-1 rounded-xl mb-3 w-full overflow-x-auto whitespace-nowrap" role="group" aria-label="Inquiry list">
                        <button type="button" data-tab="new" id="inq-tab-new" aria-pressed="true" onclick="switchInquiryTab('new')" class="tab-btn-inq active flex-1 min-w-[72px] py-2.5 px-3 text-xs font-bold rounded-lg transition whitespace-nowrap bg-white text-indigo-600 shadow-sm">New</button>
                        <button type="button" data-tab="mine" id="inq-tab-mine" aria-pressed="false" onclick="switchInquiryTab('mine')" class="tab-btn-inq flex-1 min-w-[72px] py-2.5 px-3 text-xs font-bold rounded-lg transition whitespace-nowrap text-gray-500 hover:bg-white/60">Mine</button>
                        <button type="button" data-tab="all" id="inq-tab-all" aria-pressed="false" onclick="switchInquiryTab('all')" class="tab-btn-inq flex-1 min-w-[72px] py-2.5 px-3 text-xs font-bold rounded-lg transition whitespace-nowrap text-gray-500 hover:bg-white/60">All</button>
                        <button type="button" data-tab="closed" id="inq-tab-closed" aria-pressed="false" onclick="switchInquiryTab('closed')" class="tab-btn-inq flex-1 min-w-[72px] py-2.5 px-3 text-xs font-bold rounded-lg transition whitespace-nowrap text-gray-500 hover:bg-white/60">Closed</button>
                    </div>
                    <div id="inquiryList" class="flex flex-col gap-2 min-h-[40vh] content-start" aria-live="polite"></div>
                    <div class="text-center mt-4"><button id="inquiryMore" type="button" class="hidden px-5 bg-white border border-gray-300 text-gray-700 font-bold rounded-lg text-sm" style="min-height: 44px;">Load more</button></div>
                </div>
`, 'quotationsView');
