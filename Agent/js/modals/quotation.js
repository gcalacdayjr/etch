// ==========================================================
// MODALS/QUOTATION.JS
// Markup for: newQuotationModal, pdfPreviewModal, editQuotationModal
// Quotation screens: new quotation, quotation PDF preview, edit quotation.
// Registered into AppComponents; mounted by js/components-mount.js.
// ==========================================================

AppComponents.register('quotation', `
            <div id="newQuotationModal" class="hidden fixed inset-0 bg-gray-50 z-[1002] flex flex-col h-full w-full">
                <header class="bg-white border-b border-gray-200 px-3 py-3 flex items-center justify-between sticky top-0 shadow-sm z-10">
                    <div class="flex items-center gap-3">
                        <button onclick="closeFSModal('newQuotationModal')" class="p-1.5 rounded-full hover:bg-gray-100">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                        </button>
                        <h2 class="text-lg font-bold text-gray-900">New Quotation</h2>
                    </div>
                    <button onclick="clearQuotationForm()" class="text-xs font-bold text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg transition border border-red-100">
                        Clear Draft
                    </button>
                </header>
                <div class="flex-1 overflow-y-auto p-4">
                    <div class="max-w-xl mx-auto">
                        <form id="quotationForm" class="space-y-4">
                            <div class="bg-white p-4 sm:p-5 rounded-xl shadow-sm border border-gray-200">
                                <h2 class="text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
                                    <svg class="w-5 h-5 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
                                    Customer Details
                                </h2>
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div class="relative">
                                        <input type="text" id="customerName" name="customerName" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="Customer Name" required autocomplete="off">
                                    </div>
                                    <input type="text" id="customerTIN" name="customerTIN" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="TIN (Optional)">
                                    <input type="text" id="customerAddress" name="customerAddress" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none sm:col-span-2" placeholder="Full Address" required>
                                    <input type="text" id="paymentTerms" name="paymentTerms" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none sm:col-span-2" placeholder="Terms of Payment (e.g. 50% DP, 50% upon completion)">
                                </div>
                            </div>
                            <div class="bg-white p-4 sm:p-5 rounded-xl shadow-sm border border-gray-200">
                                <h2 class="text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
                                    <svg class="w-5 h-5 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
                                    Order Items
                                </h2>
                                <div id="lineItemsContainer" class="space-y-3 mb-3"></div>
                                <button type="button" class="w-full py-2.5 border-2 border-dashed border-indigo-200 text-indigo-600 bg-indigo-50 font-bold rounded-lg text-sm" onclick="addLineItem()">+ Add Item</button>
                            </div>
                            <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-6 rounded-lg transition shadow-md">
                                Generate Quote
                            </button>
                        </form>
                    </div>
                </div>
            </div>
            <div id="pdfPreviewModal" class="hidden fixed inset-0 bg-black/90 backdrop-blur-sm z-[2000] flex flex-col">
                <div class="shrink-0 flex items-center justify-between px-3 py-2 bg-black/70 border-b border-white/10">
                    <div class="flex items-center gap-2 shrink-0">
                        <button onclick="closeFSModal('pdfPreviewModal')"
                            class="bg-red-500 hover:bg-red-600 text-white font-bold px-3 py-1.5 rounded text-xs shadow transition">
                            ✕ Close
                        </button>
                        <button id="pdfNavPrev" onclick="PDFNav.navigate(-1)" class="text-white hover:bg-white/20 p-1.5 rounded transition" title="Previous Quotation">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"></path></svg>
                        </button>
                        <span id="pdfNavCounter" class="text-white/60 text-xs font-bold min-w-[40px] text-center"></span>
                        <button id="pdfNavNext" onclick="PDFNav.navigate(1)" class="text-white hover:bg-white/20 p-1.5 rounded transition" title="Next Quotation">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
                        </button>
                    </div>
                    
                    <div class="flex items-center gap-1">
                        <button onclick="let inp = document.getElementById('pdfZoomInput'); inp.value = Math.max(20, parseInt(inp.value) - 10); applyPDFZoom(inp.value);" class="text-white hover:bg-white/20 p-1.5 rounded transition" title="Zoom Out">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 12H4"></path></svg>
                        </button>
                        <div class="flex items-center bg-white/10 rounded px-1.5 py-0.5">
                            <input type="number" id="pdfZoomInput" min="20" max="200" value="100" 
                                class="w-10 bg-transparent text-white text-xs font-bold text-center outline-none" 
                                onchange="applyPDFZoom(this.value)">
                            <span class="text-white text-xs font-bold pr-1">%</span>
                        </div>
                        <button onclick="let inp = document.getElementById('pdfZoomInput'); inp.value = Math.min(200, parseInt(inp.value) + 10); applyPDFZoom(inp.value);" class="text-white hover:bg-white/20 p-1.5 rounded transition" title="Zoom In">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
                        </button>
                    </div>

                    <div class="flex items-center gap-2">
                        <button onclick="fitPDFToScreen()"
                            class="shrink-0 bg-white/20 hover:bg-white/30 text-white p-1.5 rounded transition border border-white/10" title="Fit to Page">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"></path></svg>
                        </button>
                        <button onclick="downloadPDF(window._currentPreviewQNum)"
                            class="shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white p-1.5 rounded shadow transition" title="Download PDF">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                        </button>
                    </div>
                </div>
                <div id="pdfPreviewViewport" class="flex-1 overflow-auto flex items-start justify-start p-0 sm:p-4">
                    <div id="pdfScaleWrapper" style="transform-origin: top left; transition: transform 0.1s ease; will-change: transform;">
                        <div id="quotation-document" style="background-color: white; width: 8.5in; height: 10.6in; padding: 0.3in 0.4in; box-sizing: border-box; color: #000; font-size: 12px; display: flex; flex-direction: column; overflow: hidden; position: relative;">
                            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px;">
                                <div style="display: flex; gap: 15px; height: 95px;">
                                    <img id="pdf-logo-1" src="" style="height: 100%; width: auto; object-fit: contain;" alt="Logo 1">
                                    <div style="display: flex; flex-direction: column; justify-content: space-between; height: 100%;">
                                        <img id="pdf-logo-2" src="" style="height: 52px; width: auto; object-fit: contain; align-self: flex-start;" alt="Logo 2">
                                        <div style="font-size: 11px; line-height: 1.2;">
                                            <strong>Operated by: Generoso T. Calacday Jr.</strong><br>
                                            Karuhatan Valenzuela City<br>
                                            www.etchsignage.com
                                        </div>
                                    </div>
                                </div>
                                <h1 style="font-size: 26px; font-weight: bold; color: #194447; margin: 0; text-transform: uppercase;">Quotation</h1>
                            </div>
                            <div style="display: flex; justify-content: space-between; border: 0.5pt solid #000; padding: 8px; margin-bottom: 10px;">
                                <div style="width: 55%;">
                                    <strong>FOR:</strong><br><br>
                                    <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
                                        <tr><td style="width: 110px; font-weight: bold; padding: 12px 4px; vertical-align: top;">Registered Name</td><td style="width: 10px; padding: 12px 4px; vertical-align: top;">:</td><td style="padding: 12px 4px; vertical-align: top;"><span id="pdf-reg-name"></span></td></tr>
                                        <tr><td style="width: 110px; font-weight: bold; padding: 12px 4px; vertical-align: top;">TIN</td><td style="width: 10px; padding: 12px 4px; vertical-align: top;">:</td><td style="padding: 12px 4px; vertical-align: top;"><span id="pdf-tin"></span></td></tr>
                                        <tr><td style="width: 110px; font-weight: bold; padding: 12px 4px; vertical-align: top;">Business Address</td><td style="width: 10px; padding: 12px 4px; vertical-align: top;">:</td><td style="padding: 12px 4px; vertical-align: top;"><span id="pdf-bus-address"></span></td></tr>
                                    </table>
                                </div>
                                <div style="width: 40%;">
                                    <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
                                        <tr><td style="width: 90px; font-weight: bold; padding: 12px 4px; vertical-align: top;">Date</td><td style="width: 10px; padding: 12px 4px; vertical-align: top;">:</td><td style="text-align: right; padding: 12px 4px; vertical-align: top;"><span id="pdf-q-date"></span></td></tr>
                                        <tr><td style="width: 90px; font-weight: bold; padding: 12px 4px; vertical-align: top;">Quote No.</td><td style="width: 10px; padding: 12px 4px; vertical-align: top;">:</td><td style="text-align: right; padding: 12px 4px; vertical-align: top;"><span id="pdf-q-no"></span></td></tr>
                                        <tr><td style="width: 90px; font-weight: bold; padding: 12px 4px; vertical-align: top;">Valid Until</td><td style="width: 10px; padding: 12px 4px; vertical-align: top;">:</td><td style="text-align: right; padding: 12px 4px; vertical-align: top;"><span id="pdf-q-valid"></span></td></tr>
                                        <tr><td style="width: 90px; font-weight: bold; padding: 12px 4px; vertical-align: top;">Terms of Payment</td><td style="width: 10px; padding: 12px 4px; vertical-align: top;">:</td><td style="text-align: right; padding: 12px 4px; vertical-align: top;"><span id="pdf-payment-terms"></span></td></tr>
                                    </table>
                                </div>
                            </div>
                            <table style="width: 100%; border-collapse: collapse; margin-bottom: 5px; table-layout: fixed; empty-cells: show;">
                                <thead>
                                    <tr>
                                        <th style="width: 50%; border: 0.5pt solid #000; padding: 4px 12px; text-align: center; font-weight: bold; background-color: #e0e0e0;">Item Description/Nature of Service</th>
                                        <th style="width: 12%; border: 0.5pt solid #000; padding: 4px 12px; text-align: center; font-weight: bold; background-color: #e0e0e0;">Quantity</th>
                                        <th style="width: 19%; border: 0.5pt solid #000; padding: 4px 12px; text-align: center; font-weight: bold; background-color: #e0e0e0;">Unit Cost/Price</th>
                                        <th style="width: 19%; border: 0.5pt solid #000; padding: 4px 12px; text-align: center; font-weight: bold; background-color: #e0e0e0;">Amount</th>
                                    </tr>
                                </thead>
                                <tbody id="pdf-table-body"></tbody>
                            </table>
                            <div style="display: flex; flex-direction: row; justify-content: space-between; align-items: center; margin-bottom: 10px; margin-top: 5px;">
                                <div style="color: red; font-weight: bold; font-size: 14px; margin: 0; flex-grow: 1; text-align: center; padding-right: 15px;">"THIS DOCUMENT IS NOT VALID FOR CLAIM OF INPUT TAX"</div>
                                <div style="display: flex; width: 250px; border: 0.5pt solid #000; padding: 4px 12px 4px 5px; font-weight: bold; font-size: 14px; box-sizing: border-box;">
                                    <div style="flex-grow: 1; text-align: left;">TOTAL AMOUNT</div>
                                    <div id="pdf-total-amt" style="text-align: right;"></div>
                                </div>
                            </div>
                            <div style="margin-top: auto; display: flex; flex-direction: column;">
                                <div style="display: flex; justify-content: space-between; font-size: 11px; line-height: 1.3; margin-bottom: 5px;">
                                    <div style="width: 48%;"><strong>Payment:</strong><br>Cheques: Generoso T. Calacday Jr.<br>Bank Transfer: BDO, Maya Bank, Maribank<br>Cash Payment</div>
                                    <div style="width: 48%;"><strong>Terms & Conditions:</strong><br>This document is an estimate for the project and is not a valid invoice.<br>Prices indicated herein are subject to negotiation. The final agreed pricing will be formally presented and confirmed in the Purchase Order.</div>
                                </div>
                                <div style="display: flex; justify-content: space-between;">
                                    <div style="width: 48%; position: relative; margin-top: 15px;">
                                        Accepted by:
                                        <div style="text-align: center;">
                                            <img src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" style="visibility: hidden; height: 75px; width: auto; margin-bottom: -45px; position: relative; z-index: 10; display: inline-block;">
                                            <div style="position: relative; z-index: 1; text-align: center; margin-top: 15px; margin-bottom: 2px; color: transparent;">.</div>
                                            <div style="position: relative; z-index: 1; border-top: 0.5pt solid #000; text-align: center; padding-top: 3px; font-size: 11px;">Client Signature / Date</div>
                                        </div>
                                    </div>
                                    <div style="width: 48%; position: relative; margin-top: 15px;">
                                        Prepared by:
                                        <div style="text-align: center;">
                                            <img id="pdf-prep-sig" src="" alt="Signature" style="visibility: hidden; height: 75px; width: auto; object-fit: contain; margin-bottom: -45px; top: -10px; position: relative; z-index: 10; display: inline-block;">
                                            <div style="position: relative; z-index: 1; text-align: center; margin-top: 15px; margin-bottom: 2px;">
                                                <span id="pdf-prep-by" style="font-weight: bold;"></span> / <span id="pdf-prep-phone"></span>
                                            </div>
                                            <div style="position: relative; z-index: 1; border-top: 0.5pt solid #000; text-align: center; padding-top: 3px; font-size: 11px; color: transparent;">.</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div id="editQuotationModal" class="hidden fixed inset-0 bg-gray-50 z-[1002] flex flex-col h-full w-full">
                <header class="bg-white border-b border-gray-200 px-3 py-3 flex items-center justify-between sticky top-0 shadow-sm z-10">
                    <div class="flex items-center gap-3">
                        <button onclick="closeFSModal('editQuotationModal')" class="p-1.5 rounded-full hover:bg-gray-100">
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                        </button>
                        <h2 class="text-lg font-bold text-gray-900">Edit Quotation</h2>
                    </div>
                </header>
                <div class="flex-1 overflow-y-auto p-4">
                    <div class="max-w-xl mx-auto">
                        <form id="editQuotationForm" class="space-y-4">
                            <input type="hidden" id="editQNumber">
                            <div class="bg-white p-4 sm:p-5 rounded-xl shadow-sm border border-gray-200">
                                <h2 class="text-base font-bold text-gray-800 mb-3">Customer Details</h2>
                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div class="relative">
                                        <input type="text" id="editCustomerName" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="Customer Name" required autocomplete="off">
                                    </div>
                                    <input type="text" id="editCustomerTIN" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="TIN (Optional)">
                                    <input type="text" id="editCustomerAddress" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none sm:col-span-2" placeholder="Full Address" required>
                                    <input type="text" id="editPaymentTerms" class="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none sm:col-span-2" placeholder="Terms of Payment (e.g. 50% DP, 50% upon completion)">
                                </div>
                            </div>
                            <div class="bg-white p-4 sm:p-5 rounded-xl shadow-sm border border-gray-200">
                                <h2 class="text-base font-bold text-gray-800 mb-3">Order Items</h2>
                                <div id="editLineItemsContainer" class="space-y-3 mb-3"></div>
                                <button type="button" class="w-full py-2.5 border-2 border-dashed border-amber-200 text-amber-600 bg-amber-50 font-bold rounded-lg text-sm" onclick="addEditLineItem()">+ Add Item</button>
                            </div>
                            <button type="submit" class="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-2.5 px-6 rounded-lg transition shadow-md">
                                Save Changes
                            </button>
                        </form>
                    </div>
                </div>
            </div>
`);
