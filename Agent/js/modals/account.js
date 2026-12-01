// ==========================================================
// MODALS/ACCOUNT.JS
// Markup for: updateProfileModal, uploadSigModal, uploadAvatarModal, updatePasswordModal, uploadLogosModal
// Account settings: profile, signature, photo, password, logos.
// Registered into AppComponents; mounted by js/components-mount.js.
// ==========================================================

AppComponents.register('account', `
            <div id="updateProfileModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1001] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                    <header class="bg-gray-50 border-b border-gray-200 px-4 py-3 flex justify-between items-center">
                        <h2 class="font-bold text-gray-900">Update Profile</h2>
                        <button onclick="closeFSModal('updateProfileModal')"><svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                    </header>
                    <form id="updateProfileForm" class="p-4 space-y-3">
                        <div>
                            <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Username</label>
                            <input type="text" id="updUsername" class="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 outline-none focus:ring-2 focus:ring-indigo-500" required placeholder="Username">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Display Name</label>
                            <input type="text" id="updDisplayName" class="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Display Name">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Email</label>
                            <input type="email" id="updEmail" class="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 outline-none focus:ring-2 focus:ring-indigo-500" required placeholder="Email">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Contact</label>
                            <input type="text" id="updContact" class="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 outline-none focus:ring-2 focus:ring-indigo-500" required placeholder="Contact">
                        </div>
                        <div class="pt-1">
                            <label class="block text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-1">Password to Confirm</label>
                            <input type="password" id="updPassConfirm" class="w-full px-3 py-2 border border-indigo-100 bg-indigo-50 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" required placeholder="Enter your password">
                        </div>
                        <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-lg shadow-sm transition">Save Changes</button>
                    </form>
                </div>
            </div>
            <div id="uploadSigModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1001] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                    <header class="bg-gray-50 border-b border-gray-200 px-4 py-3 flex justify-between"><h2 class="font-bold text-gray-900">Upload Signature</h2><button onclick="closeFSModal('uploadSigModal')"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></button></header>
                    <form id="uploadSigForm" class="p-4 space-y-3 text-center">
                        <svg class="w-10 h-10 text-gray-400 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>
                        <input type="file" id="sigFile" accept="image/*" required class="w-full text-xs text-gray-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-gray-100">
                        <input type="password" id="sigPass" class="w-full px-3 py-2 border rounded-lg" placeholder="Password" required>
                        <button type="submit" class="w-full bg-indigo-600 text-white font-bold py-2 rounded-lg">Upload</button>
                    </form>
                </div>
            </div>
            <div id="uploadAvatarModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1001] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                    <header class="bg-gray-50 border-b border-gray-200 px-4 py-3 flex justify-between items-center">
                        <h2 class="font-bold text-gray-900">Profile Photo</h2>
                        <button onclick="closeFSModal('uploadAvatarModal')"><svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                    </header>
                    <form id="uploadAvatarForm" class="p-4 space-y-4">
                        <div class="flex flex-col items-center gap-3">
                            <div class="relative w-24 h-24 rounded-full border-2 border-indigo-100 bg-gray-50 overflow-hidden flex items-center justify-center">
                                <img id="avatarPreviewImg" src="" class="hidden w-full h-full object-cover">
                                <div id="avatarPreviewPlaceholder" class="flex flex-col items-center text-gray-300">
                                    <svg class="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                                </div>
                            </div>
                            <label class="cursor-pointer bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs px-4 py-2 rounded-lg border border-indigo-200 transition">
                                Choose Photo
                                <input type="file" id="avatarFile" accept="image/*" required class="hidden">
                            </label>
                        </div>
                        <input type="password" id="avatarPass" class="w-full px-3 py-2 border border-gray-200 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Password to confirm" required>
                        <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-lg transition shadow-sm">Upload Photo</button>
                    </form>
                </div>
            </div>
            <div id="updatePasswordModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1001] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                    <header class="bg-gray-50 border-b border-gray-200 px-4 py-3 flex justify-between"><h2 class="font-bold text-gray-900">Change Password</h2><button onclick="closeFSModal('updatePasswordModal')"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button></header>
                    <form id="updatePasswordForm" class="p-4 space-y-3">
                        <input type="password" id="updOldPass" class="w-full px-3 py-2 border rounded-lg" placeholder="Current Password" required>
                        <input type="password" id="updNewPass" class="w-full px-3 py-2 border rounded-lg" placeholder="New Password" required>
                        <button type="submit" class="w-full bg-gray-800 text-white font-bold py-2 rounded-lg">Update</button>
                    </form>
                </div>
            </div>
            <div id="uploadLogosModal" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[1001] flex items-center justify-center p-4">
                <div class="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
                    <header class="bg-gray-50 border-b border-gray-200 px-4 py-3 flex justify-between items-center">
                        <h2 class="font-bold text-gray-900">Manage Company Logos</h2>
                        <button onclick="closeFSModal('uploadLogosModal')"><svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
                    </header>
                    <div class="p-4 space-y-5">
                        <div class="bg-gray-50 border border-gray-200 rounded-xl p-3">
                            <p class="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Logo 1 <span class="text-gray-400 font-normal normal-case">(Main / Square)</span></p>
                            <div class="flex items-center gap-3 mb-3"><img id="logoPreview1" src="" alt="Logo 1" class="w-14 h-14 object-contain rounded-lg border border-gray-200 bg-white p-1"><span class="text-xs text-gray-400">Current logo preview</span></div>
                            <form id="uploadLogo1Form" class="space-y-2">
                                <input type="file" id="logo1File" accept="image/*" required class="w-full text-xs text-gray-500 file:mr-2 file:py-1.5 file:px-3 file:rounded file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-bold">
                                <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-lg text-sm transition">Upload Logo 1</button>
                            </form>
                        </div>
                        <div class="bg-gray-50 border border-gray-200 rounded-xl p-3">
                            <p class="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Logo 2 <span class="text-gray-400 font-normal normal-case">(Secondary / Wide)</span></p>
                            <div class="flex items-center gap-3 mb-3"><img id="logoPreview2" src="" alt="Logo 2" class="w-14 h-14 object-contain rounded-lg border border-gray-200 bg-white p-1"><span class="text-xs text-gray-400">Current logo preview</span></div>
                            <form id="uploadLogo2Form" class="space-y-2">
                                <input type="file" id="logo2File" accept="image/*" required class="w-full text-xs text-gray-500 file:mr-2 file:py-1.5 file:px-3 file:rounded file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-bold">
                                <button type="submit" class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-lg text-sm transition">Upload Logo 2</button>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
`);
