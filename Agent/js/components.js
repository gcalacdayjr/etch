// ==========================================================
// COMPONENTS.JS
// Registry that injects the modal / window markup into the page.
// The markup itself lives in js/modals/<domain>.js (one file per feature area), so changing one window
// means reading one small file. Each file calls AppComponents.register(name, html);
// js/components-mount.js then mounts everything once, before the other scripts attach listeners.
// ==========================================================

const AppComponents = {
    parts: [],

    register(name, html) {
        this.parts.push({ name, html });
    },

    mount() {
        if (document.getElementById('app-modals-container')) return;
        const modalContainer = document.createElement('div');
        modalContainer.id = 'app-modals-container';
        modalContainer.innerHTML = this.parts.map(p => p.html).join('\n');
        document.body.appendChild(modalContainer);
    }
};

window.AppComponents = AppComponents;
