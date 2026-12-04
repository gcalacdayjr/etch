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
    contact: {
        phone: '',        // e.g. '0917 000 0000'
        email: '',        // e.g. 'hello@etchsignage.com'
        messenger: '',    // Facebook Messenger link, e.g. 'https://m.me/yourpage'
        facebook: ''      // Facebook page link
    },

    // Where the quote form sends requests (the Worker in www/worker). Empty = the form shows a "not set up yet" notice.
    inquiryUrl: '',
    // Free Cloudflare Turnstile site key (spam protection). Empty = no challenge shown.
    turnstileSiteKey: ''
};
