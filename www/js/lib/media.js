// ==========================================================
// LIB/MEDIA.JS
// Turns a Google Drive picture link (what the shared Apps Script returns) into a fast, resized image address.
// Pure function (window.EtchMedia in the browser, require() in tests). Other links pass through unchanged.
// Same base conversion as formatImageUrl in Agent/js/globals.js, plus an optional width.
// ==========================================================

(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.EtchMedia = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function driveId(url) {
        const s = String(url || '');
        let m = /drive\.google\.com\/file\/d\/([\w-]+)/.exec(s);
        if (!m) m = /drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([\w-]+)/.exec(s);
        if (!m) m = /lh3\.googleusercontent\.com\/d\/([\w-]+)/.exec(s);
        return m ? m[1] : null;
    }

    // mediaUrl(link, { w: 800 }) -> https://lh3.googleusercontent.com/d/<id>=w800  (Google resizes it for us)
    function mediaUrl(url, opts) {
        const id = driveId(url);
        if (!id) return url ? String(url) : '';
        const w = opts && Number(opts.w);
        return 'https://lh3.googleusercontent.com/d/' + id + (w > 0 ? '=w' + Math.min(Math.round(w), 2000) : '');
    }

    return { mediaUrl, driveId };
});
