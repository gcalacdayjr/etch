// ==========================================================
// MODALS/WEBSITE.JS
// Markup for: websiteModal (Superuser "Website" manager: products, photos, contact) and websiteProductModal
// (full-screen product editor). Behaviour: js/website.js and js/website-product.js.
// Registered into AppComponents; mounted by js/components-mount.js.
// ==========================================================

AppComponents.register('website', `
            <div id="websiteModal" class="hidden fixed inset-0 bg-gray-50 z-[1002] flex flex-col h-full w-full">
                <header class="bg-white border-b border-gray-200 px-3 py-3 flex items-center gap-3 sticky top-0 shadow-sm z-10">
                    <button onclick="closeFSModal('websiteModal')" class="p-1.5 rounded-full hover:bg-gray-100" aria-label="Back" title="Back">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                    </button>
                    <h2 class="text-lg font-bold text-gray-900 flex-1">Website</h2>
                    <a id="webViewSite" href="https://www.etchsignage.com/" target="_blank" rel="noopener" class="px-3 text-sm font-bold text-indigo-600 hover:bg-indigo-50 rounded-lg flex items-center" style="min-height: 44px;">View site</a>
                </header>
                <div class="px-4 pt-3 shrink-0">
                    <div class="max-w-2xl mx-auto flex bg-gray-200/70 p-1 rounded-xl" role="group" aria-label="Website sections">
                        <button type="button" id="web-tab-products" data-tab="products" aria-pressed="true" class="web-tab flex-1 py-2.5 text-xs font-bold rounded-lg transition bg-white text-indigo-600 shadow-sm">Products</button>
                        <button type="button" id="web-tab-content" data-tab="content" aria-pressed="false" class="web-tab flex-1 py-2.5 text-xs font-bold rounded-lg transition text-gray-500 hover:bg-white/60">Photos and contact</button>
                    </div>
                </div>
                <div id="webPanelProducts" class="flex-1 overflow-y-auto p-4">
                    <div class="max-w-2xl mx-auto pb-8">
                        <p class="text-xs text-gray-500 mb-3">Changes show on the website within about 10 minutes. Use the arrows to change the order customers see.</p>
                        <div id="webProductList" class="flex flex-col gap-2" aria-live="polite"></div>
                        <button id="webAddProduct" type="button" class="mt-3 w-full border-2 border-dashed border-indigo-200 text-indigo-600 bg-indigo-50 hover:bg-indigo-100 font-bold rounded-xl text-sm" style="min-height: 48px;">+ Add product</button>
                    </div>
                </div>
                <div id="webPanelContent" class="hidden flex-1 overflow-y-auto p-4">
                    <div class="max-w-2xl mx-auto space-y-4 pb-8">
                        <section class="bg-white rounded-xl shadow-sm border border-gray-200 p-4" aria-labelledby="webPhotosH">
                            <h3 id="webPhotosH" class="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-3">Home page photos</h3>
                            <div class="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <p class="text-sm font-bold text-gray-800 mb-1">Main photo (top of the page)</p>
                                    <img id="webHeroImg" alt="Current main photo" class="hidden w-full aspect-[4/3] object-cover rounded-lg border border-gray-200 bg-gray-100 mb-2">
                                    <p id="webHeroEmpty" class="text-xs text-gray-400 mb-2">No photo set.</p>
                                    <button id="webHeroBtn" type="button" class="w-full border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 font-bold rounded-lg text-sm" style="min-height: 44px;">Replace photo</button>
                                    <input id="webHeroFile" type="file" accept="image/png,image/jpeg,image/webp" class="hidden">
                                </div>
                                <div>
                                    <p class="text-sm font-bold text-gray-800 mb-1">About photo (materials)</p>
                                    <img id="webAboutImg" alt="Current about photo" class="hidden w-full aspect-[4/3] object-cover rounded-lg border border-gray-200 bg-gray-100 mb-2">
                                    <p id="webAboutEmpty" class="text-xs text-gray-400 mb-2">No photo set.</p>
                                    <button id="webAboutBtn" type="button" class="w-full border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 font-bold rounded-lg text-sm" style="min-height: 44px;">Replace photo</button>
                                    <input id="webAboutFile" type="file" accept="image/png,image/jpeg,image/webp" class="hidden">
                                </div>
                            </div>
                            <p class="text-xs text-gray-400 mt-3">The picture is shrunk and uploaded as soon as you choose it. The company logo comes from Profile, Manage Logos.</p>
                        </section>
                        <section class="bg-white rounded-xl shadow-sm border border-gray-200 p-4" aria-labelledby="webContactH">
                            <h3 id="webContactH" class="text-[11px] font-bold text-gray-400 uppercase tracking-widest mb-3">Contact details on the website</h3>
                            <div class="space-y-3">
                                <div><label for="webPhone" class="block text-xs font-bold text-gray-500 mb-1">Phone</label><input id="webPhone" type="tel" autocomplete="off" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="0917 000 0000"><p class="web-err text-xs text-red-600 font-semibold mt-1" id="web-err-contact_phone" hidden></p></div>
                                <div><label for="webEmail" class="block text-xs font-bold text-gray-500 mb-1">Email</label><input id="webEmail" type="email" autocomplete="off" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="hello@example.com"><p class="web-err text-xs text-red-600 font-semibold mt-1" id="web-err-contact_email" hidden></p></div>
                                <div><label for="webMessenger" class="block text-xs font-bold text-gray-500 mb-1">Messenger link</label><input id="webMessenger" type="url" autocomplete="off" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="https://m.me/yourpage"><p class="web-err text-xs text-red-600 font-semibold mt-1" id="web-err-contact_messenger" hidden></p></div>
                                <div><label for="webFacebook" class="block text-xs font-bold text-gray-500 mb-1">Facebook page link</label><input id="webFacebook" type="url" autocomplete="off" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="https://facebook.com/yourpage"><p class="web-err text-xs text-red-600 font-semibold mt-1" id="web-err-contact_facebook" hidden></p></div>
                            </div>
                            <p class="text-xs text-gray-400 mt-2">Leave a box empty to hide it on the website. Links must start with https://.</p>
                            <button id="webSaveContact" type="button" class="mt-3 w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl" style="min-height: 48px;">Save contact details</button>
                        </section>
                    </div>
                </div>
            </div>

            <div id="websiteProductModal" class="hidden fixed inset-0 bg-gray-50 z-[1003] flex flex-col h-full w-full">
                <header class="bg-white border-b border-gray-200 px-3 py-3 flex items-center gap-3 sticky top-0 shadow-sm z-10">
                    <button onclick="closeFSModal('websiteProductModal')" class="p-1.5 rounded-full hover:bg-gray-100" aria-label="Back to products" title="Back">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
                    </button>
                    <h2 id="webpTitle" class="text-lg font-bold text-gray-900 flex-1 truncate">Product</h2>
                </header>
                <div class="flex-1 overflow-y-auto p-4">
                    <form id="webpForm" class="max-w-2xl mx-auto space-y-4 pb-6" novalidate>
                        <section class="bg-white rounded-xl shadow-sm border border-gray-200 p-4 space-y-3">
                            <div><label for="webpName" class="block text-xs font-bold text-gray-500 mb-1">Product name *</label><input id="webpName" maxlength="120" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none"><p class="web-err text-xs text-red-600 font-semibold mt-1" id="webp-err-name" hidden></p></div>
                            <div><label for="webpType" class="block text-xs font-bold text-gray-500 mb-1">Type *</label>
                                <select id="webpType" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none">
                                    <option value="letters">Letters and logos</option><option value="marker">Markers and plaques</option><option value="signboard">Signboards</option><option value="sticker">Stickers</option>
                                </select><p class="web-err text-xs text-red-600 font-semibold mt-1" id="webp-err-type" hidden></p></div>
                            <div><label for="webpMaterials" class="block text-xs font-bold text-gray-500 mb-1">Materials * (separate with commas)</label><input id="webpMaterials" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="Brass, Stainless Steel"><p class="web-err text-xs text-red-600 font-semibold mt-1" id="webp-err-materials" hidden></p></div>
                            <div><label for="webpSummary" class="block text-xs font-bold text-gray-500 mb-1">Short summary * (shown on the product card)</label><input id="webpSummary" maxlength="300" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none"><p class="web-err text-xs text-red-600 font-semibold mt-1" id="webp-err-summary" hidden></p></div>
                        </section>
                        <section class="bg-white rounded-xl shadow-sm border border-gray-200 p-4 space-y-3">
                            <div><label for="webpDescription" class="block text-xs font-bold text-gray-500 mb-1">Description</label><textarea id="webpDescription" rows="4" maxlength="2000" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none"></textarea></div>
                            <div><label for="webpSizes" class="block text-xs font-bold text-gray-500 mb-1">Sizes</label><input id="webpSizes" maxlength="300" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="Made to size."></div>
                            <div><label for="webpDetails" class="block text-xs font-bold text-gray-500 mb-1">Details (one point per line)</label><textarea id="webpDetails" rows="3" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none"></textarea></div>
                            <div><label for="webpKeywords" class="block text-xs font-bold text-gray-500 mb-1">Search words (separate with commas)</label><input id="webpKeywords" class="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none" placeholder="plaque, nameplate, door sign"><p class="text-xs text-gray-400 mt-1">Words customers might type when they search.</p></div>
                        </section>
                        <section class="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
                            <p class="text-sm font-bold text-gray-800 mb-2">Picture</p>
                            <img id="webpImg" alt="Product picture" class="hidden w-full max-h-56 object-contain rounded-lg border border-gray-200 bg-gray-100 mb-2">
                            <p id="webpImgEmpty" class="text-xs text-gray-400 mb-2">No picture. The card shows a coloured tile.</p>
                            <p class="web-err text-xs text-red-600 font-semibold mb-2" id="webp-err-imageUrl" hidden></p>
                            <div class="flex gap-2">
                                <button id="webpPicBtn" type="button" class="flex-1 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 font-bold rounded-lg text-sm" style="min-height: 44px;">Choose picture</button>
                                <button id="webpPicRemove" type="button" class="hidden border border-red-300 text-red-600 bg-white hover:bg-red-50 font-bold rounded-lg text-sm px-4" style="min-height: 44px;">Remove</button>
                            </div>
                            <input id="webpFile" type="file" accept="image/png,image/jpeg,image/webp" class="hidden">
                        </section>
                        <section class="bg-white rounded-xl shadow-sm border border-gray-200 p-4 space-y-3">
                            <label class="flex items-start gap-3 text-sm text-gray-800"><input id="webpPublished" type="checkbox" class="mt-1 w-5 h-5 rounded"><span><b>Show on the website</b><br><span class="text-xs text-gray-500">Turn off to hide it without deleting.</span></span></label>
                            <label class="flex items-start gap-3 text-sm text-gray-800"><input id="webpFeatured" type="checkbox" class="mt-1 w-5 h-5 rounded"><span><b>Feature on the home page</b><br><span class="text-xs text-gray-500">The home page shows up to four featured products.</span></span></label>
                            <p id="webpSlug" class="hidden text-xs text-gray-400"></p>
                        </section>
                    </form>
                </div>
                <div class="shrink-0 bg-white border-t border-gray-200 p-3 flex gap-2" style="padding-bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px));">
                    <button id="webpDelete" type="button" class="hidden px-4 border border-red-300 text-red-600 bg-white hover:bg-red-50 font-bold rounded-xl text-sm" style="min-height: 48px;">Delete</button>
                    <button id="webpSave" type="button" class="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md" style="min-height: 48px;">Save product</button>
                </div>
            </div>
`);
