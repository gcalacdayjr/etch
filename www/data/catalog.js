// ==========================================================
// DATA/CATALOG.JS
// The product list that search, the product page and the quote form all read.
// Owner: edit the text freely, add or remove entries, and keep each `slug` unique (it becomes the link).
// type: letters | marker | signboard | sticker.   Leave `image` empty to show a coloured tile.
// ==========================================================

window.ETCH_CATALOG = [
    {
        slug: 'acrylic-build-up-letters',
        name: 'Acrylic Build-up Letters and Logos',
        type: 'letters',
        materials: ['Acrylic'],
        summary: 'Dimensional letters and logos built up from acrylic for storefronts and interiors.',
        description: 'Your name or logo cut and built up into clean, raised lettering. A good fit for shop fronts, reception walls and office entrances. Made to your artwork, in the colours and finish you choose.',
        sizes: 'Made to size. Tell us the width and height you have in mind.',
        details: ['Standard thickness is 3 mm; thicker on request', 'Indoor and covered outdoor use'],
        keywords: ['letters', 'logo', 'lettering', 'storefront', 'wall sign', 'build up', 'dimensional', 'office'],
        featured: true,
        image: ''
    },
    {
        slug: 'acrylic-markers',
        name: 'Acrylic Markers and Plaques',
        type: 'marker',
        materials: ['Acrylic'],
        summary: 'Door tags, office and room signs, and directory plaques in acrylic.',
        description: 'Flat acrylic markers for doors, rooms, desks and directories. Clear, tidy and easy to read, made to the size and wording you need.',
        sizes: 'Made to size.',
        details: ['Standard thickness is 3 mm; thicker on request', 'Mounted with standoffs or adhesive'],
        keywords: ['marker', 'plaque', 'door sign', 'room sign', 'nameplate', 'directory', 'office', 'interior'],
        featured: false,
        image: ''
    },
    {
        slug: 'brass-build-up-letters',
        name: 'Brass Build-up Letters and Logos',
        type: 'letters',
        materials: ['Brass'],
        summary: 'Raised brass lettering and logos with a premium, lasting finish.',
        description: 'Brass letters and logos for entrances, lobbies and landmark signage. A premium look that holds up well over time.',
        sizes: 'Made to size.',
        details: ['Standard thickness is 1 mm; thicker on request', 'Polished or brushed finish options'],
        keywords: ['letters', 'logo', 'lettering', 'gold', 'premium', 'lobby', 'build up', 'metal'],
        featured: true,
        image: ''
    },
    {
        slug: 'brass-markers',
        name: 'Brass Markers and Plaques',
        type: 'marker',
        materials: ['Brass'],
        summary: 'Brass plaques and markers for dedications, offices and commemorations.',
        description: 'Brass markers and plaques with clean, sharp lettering. Often chosen for dedications, building markers and executive offices.',
        sizes: 'Made to size.',
        details: ['Standard thickness is 1 mm; thicker on request'],
        keywords: ['marker', 'plaque', 'commemorative', 'dedication', 'etched', 'etching', 'nameplate', 'metal'],
        featured: false,
        image: ''
    },
    {
        slug: 'stainless-steel-build-up-letters',
        name: 'Stainless Steel Build-up Letters and Logos',
        type: 'letters',
        materials: ['Stainless Steel'],
        summary: 'Sleek raised stainless steel letters and logos for modern frontages.',
        description: 'Stainless steel letters and logos with a clean, modern shine. Well suited to building frontages, lobbies and corporate branding.',
        sizes: 'Made to size.',
        details: ['Standard thickness is 1 mm; thicker on request', 'Polished or brushed finish options'],
        keywords: ['stainless', 'ss', 'steel', 'letters', 'logo', 'lettering', 'modern', 'metal', 'build up'],
        featured: true,
        image: ''
    },
    {
        slug: 'stainless-steel-markers',
        name: 'Stainless Steel Markers and Plaques',
        type: 'marker',
        materials: ['Stainless Steel'],
        summary: 'Durable stainless steel plaques and markers for indoor and outdoor use.',
        description: 'Stainless steel markers and plaques that stay neat in busy and outdoor spaces. Made to your size and wording.',
        sizes: 'Made to size.',
        details: ['Standard thickness is 1 mm; thicker on request'],
        keywords: ['stainless', 'ss', 'steel', 'marker', 'plaque', 'nameplate', 'outdoor', 'metal'],
        featured: false,
        image: ''
    },
    {
        slug: 'panaflex-signage',
        name: 'Panaflex Signage',
        type: 'signboard',
        materials: ['Panaflex'],
        summary: 'Large-format panaflex signboards, single or double face, lighted or unlighted.',
        description: 'Big, bright signboards for shop fronts, roadside and events. Choose single or double face, and lighted or unlighted. Installation can be arranged after a site visit.',
        sizes: 'Made to size. Tell us the width and height in feet.',
        details: ['Single face or double face', 'Lighted or unlighted'],
        keywords: ['panaflex', 'tarpaulin', 'tarp', 'banner', 'billboard', 'signboard', 'lighted', 'lightbox', 'large'],
        featured: true,
        image: ''
    },
    {
        slug: 'vinyl-stickers',
        name: 'Vinyl Stickers',
        type: 'sticker',
        materials: ['Vinyl'],
        summary: 'Custom vinyl stickers and cut graphics for glass, walls and surfaces.',
        description: 'Vinyl stickers and cut graphics for windows, doors, walls and vehicles. Send us your design and size and we will quote it.',
        sizes: 'Made to size.',
        details: ['Quoted per request'],
        keywords: ['vinyl', 'sticker', 'stickers', 'decal', 'label', 'glass', 'window', 'cut'],
        featured: false,
        image: ''
    }
];

window.ETCH_TYPES = {
    letters: 'Letters and logos',
    marker: 'Markers and plaques',
    signboard: 'Signboards',
    sticker: 'Stickers'
};
