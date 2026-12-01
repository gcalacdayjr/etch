// ==========================================================
// FEEDBACK.JS
// Domain: toasts and confirm / password dialogs (replace native alert, confirm, prompt)
// Loaded right after globals.js. Uses inline `position:fixed` (not Tailwind's .fixed) so the
// router's "close every open .fixed window" cleanup never hides a toast or dialog.
// ==========================================================

const Feedback = (() => {
    const NOTICE_KEY = 'etch_notice';
    let host = null;
    let dialogOpen = false;

    const TYPES = {
        success: { cls: 'bg-emerald-50 border-emerald-300 text-emerald-900', icon: '\u2713', label: 'Success: ' },
        error:   { cls: 'bg-red-50 border-red-300 text-red-900',             icon: '\u2715', label: 'Error: ' },
        info:    { cls: 'bg-indigo-50 border-indigo-300 text-indigo-900',    icon: 'i',      label: '' }
    };

    // Native alert() had no type, so guess it from the wording.
    function inferType(message) {
        const m = String(message || '');
        if (/^(error|failed|could not|incorrect|an error|no statement|passwords? do not|please select|name and address|pdf generator|soa viewer|invalid|not authorized)/i.test(m)) return 'error';
        if (/(saved|updated|changed|complete|deleted|restored)/i.test(m)) return 'success';
        return 'info';
    }

    function ensureHost() {
        if (host && document.body.contains(host)) return host;
        host = document.createElement('div');
        host.id = 'toastHost';
        host.setAttribute('role', 'status');
        host.setAttribute('aria-live', 'polite');
        host.style.cssText = 'position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:3000;display:flex;flex-direction:column;align-items:center;gap:8px;padding:0 16px;pointer-events:none;';
        document.body.appendChild(host);
        return host;
    }

    function toast(message, type, ms) {
        if (!document.body) return;
        const kind = TYPES[type] ? type : inferType(message);
        const t = TYPES[kind];
        const el = document.createElement('div');
        el.className = 'rounded-xl border shadow-lg px-4 py-3 text-sm font-semibold flex items-start gap-2 w-full max-w-md ' + t.cls;
        el.style.cssText = 'pointer-events:auto;cursor:pointer;animation:fadeIn .2s ease-out;';
        el.setAttribute('title', 'Tap to dismiss');

        const icon = document.createElement('span');
        icon.setAttribute('aria-hidden', 'true');
        icon.className = 'font-black shrink-0';
        icon.textContent = t.icon;
        el.appendChild(icon);

        if (t.label) {
            const sr = document.createElement('span');
            sr.className = 'sr-only';
            sr.textContent = t.label;
            el.appendChild(sr);
        }
        const text = document.createElement('span');
        text.className = 'min-w-0 break-words';
        text.textContent = String(message == null ? '' : message); // text only: never HTML
        el.appendChild(text);

        const h = ensureHost();
        while (h.children.length >= 3) h.removeChild(h.firstChild);
        h.appendChild(el);

        const remove = () => { if (el.parentNode) el.parentNode.removeChild(el); };
        el.addEventListener('click', remove);
        setTimeout(remove, ms || (kind === 'error' ? 6000 : 3500));
        return el;
    }

    // A message to show after the page reloads (for example after sign-out).
    function notifyAfterReload(message, type) {
        try { sessionStorage.setItem(NOTICE_KEY, JSON.stringify({ message, type: type || null })); } catch (e) {}
    }
    function showPendingNotice() {
        try {
            const raw = sessionStorage.getItem(NOTICE_KEY);
            if (!raw) return;
            sessionStorage.removeItem(NOTICE_KEY);
            const n = JSON.parse(raw);
            if (n && n.message) toast(n.message, n.type || undefined);
        } catch (e) {}
    }

    // opts: { title, message, confirmText, cancelText, danger, password }
    // Resolves to: confirm -> true / false;  password -> the typed string / null.
    function openDialog(opts) {
        return new Promise((resolve) => {
            dialogOpen = true;
            const opener = document.activeElement;
            const overlay = document.createElement('div');
            overlay.style.cssText = 'position:fixed;inset:0;z-index:3100;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(17,24,39,.6);';

            const panel = document.createElement('div');
            panel.className = 'bg-white rounded-xl shadow-2xl w-full max-w-sm p-5';
            panel.setAttribute('role', 'dialog');
            panel.setAttribute('aria-modal', 'true');
            const titleId = 'dlgTitle' + Date.now();
            panel.setAttribute('aria-labelledby', titleId);

            const h = document.createElement('h2');
            h.id = titleId;
            h.className = 'text-base font-black text-gray-900 mb-1';
            h.textContent = opts.title || 'Please confirm';
            panel.appendChild(h);

            if (opts.message) {
                const p = document.createElement('p');
                p.className = 'text-sm text-gray-600 mb-3 break-words';
                p.textContent = opts.message;
                panel.appendChild(p);
            }

            let input = null;
            if (opts.password) {
                input = document.createElement('input');
                input.type = 'password';
                input.autocomplete = 'current-password';
                input.setAttribute('aria-label', opts.passwordLabel || 'Your password');
                input.placeholder = opts.passwordLabel || 'Your password';
                input.className = 'w-full px-3 py-2 mb-3 border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500';
                input.style.fontSize = '16px';
                panel.appendChild(input);
            }

            const row = document.createElement('div');
            row.className = 'flex gap-2 pt-1';
            const cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.className = 'flex-1 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 font-bold rounded-lg text-sm transition';
            cancel.style.minHeight = '44px';
            cancel.textContent = opts.cancelText || 'Cancel';
            const ok = document.createElement('button');
            ok.type = 'button';
            ok.className = opts.danger
                ? 'flex-1 border border-red-500 text-red-600 bg-white hover:bg-red-50 font-bold rounded-lg text-sm transition'
                : 'flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-sm transition shadow-sm';
            ok.style.minHeight = '44px';
            ok.textContent = opts.confirmText || 'Confirm';
            row.appendChild(cancel);
            row.appendChild(ok);
            panel.appendChild(row);
            overlay.appendChild(panel);
            document.body.appendChild(overlay);

            let done = false;
            const finish = (value) => {
                if (done) return;
                done = true;
                dialogOpen = false;
                overlay.removeEventListener('keydown', onKey, true);
                if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
                if (opener && document.contains(opener) && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
                resolve(value);
            };
            const accept = () => {
                if (input) { if (!input.value) { input.focus(); return; } finish(input.value); }
                else finish(true);
            };
            const reject = () => finish(input ? null : false);

            function onKey(e) {
                if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); reject(); return; }
                if (e.key === 'Enter' && input && e.target === input) { e.preventDefault(); accept(); return; }
                if (e.key === 'Tab') {
                    const items = Array.from(panel.querySelectorAll('input, button'));
                    const first = items[0], last = items[items.length - 1];
                    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
                }
            }
            overlay.addEventListener('keydown', onKey, true);
            ok.addEventListener('click', accept);
            cancel.addEventListener('click', reject);
            overlay.addEventListener('click', (e) => { if (e.target === overlay) reject(); });

            (input || ok).focus();
        });
    }

    return {
        toast,
        notifyAfterReload,
        showPendingNotice,
        isDialogOpen: () => dialogOpen,
        confirmAction: (opts) => openDialog(Object.assign({}, opts, { password: false })),
        askPassword: (opts) => openDialog(Object.assign({}, opts, { password: true }))
    };
})();

window.Feedback = Feedback;
window.toast = Feedback.toast;
window.confirmAction = Feedback.confirmAction;
window.askPassword = Feedback.askPassword;

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', Feedback.showPendingNotice);
else Feedback.showPendingNotice();
