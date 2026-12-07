// ==========================================================
// DATA/SITE.JS
// Business details and settings for the public site. Edit this file, nothing else, to change contact info.
// Anything left empty is simply hidden on the site.
// ==========================================================

window.ETCH_SITE = {
    name: 'ETCH Signage Trading',
    tagline: 'Professional Signage Maker and Installer',
    domain: 'https://www.etchsignage.com',

    // Shown in the footer and the contact box. Leave empty to hide.
    // This is only the FALLBACK: once the live data is on (inquiryUrl below), contact details come from the portal.
    contact: {
        phone: '',        // e.g. '0917 000 0000'
        email: '',        // e.g. 'hello@etchsignage.com'
        messenger: '',    // Facebook Messenger link, e.g. 'https://m.me/yourpage'
        facebook: ''      // Facebook page link
    },

    // The address of the Worker in www/worker. The quote form posts to it, and every page reads /catalog and /logo from it.
    // Empty = the form shows a "not set up yet" notice and the site uses only the built-in list below (data/catalog.js).
    inquiryUrl: '',
    // catalogTimeoutMs: 4000,   // optional: how long to wait for the live list before keeping the built-in one
    // Free Cloudflare Turnstile site key (spam protection). Empty = no challenge shown.
    turnstileSiteKey: ''
};
