// ==========================================================
// INQUIRY-API.JS
// Cloudflare Worker for the public website: receives quote requests from www/quote.html and stores them in D1.
// One route: POST / (JSON). Free-tier friendly: no storage service, no email service.
// Variables / secrets (Worker settings):
//   DB (D1 binding, required)   ALLOWED_ORIGINS (default https://www.etchsignage.com, comma separated)
//   TURNSTILE_SECRET (spam check, strongly recommended)   GAS_URL + GAS_SECRET (the shared Apps Script file service, for the reference picture)
//   PAGE_ACCESS_TOKEN + OWNER_PSID (optional Messenger alert)   IP_SALT (optional, any random text)
// The validation below repeats www/js/lib/validate.js on purpose (the server never trusts the browser).
// ==========================================================

const MAX_BODY_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const RATE_MAX = 5;            // requests per network address...
const RATE_WINDOW_MIN = 60;    // ...per this many minutes
const OTHER = '__other';

// ---------- validation (same rules as www/js/lib/validate.js) ----------
function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}

function isRealDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

function validateInquiry(input, opts) {
  const i = input || {};
  const today = (opts && opts.today) || new Date().toISOString().slice(0, 10);
  const errors = {};
  const out = {};

  out.name = clean(i.name, 80);
  if (out.name.length < 2) errors.name = 'Please enter your name.';

  out.email = clean(i.email, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.email)) errors.email = 'Please enter a valid email address.';

  out.contact = clean(i.contact, 30);
  const digits = out.contact.replace(/\D/g, '');
  if (!/^[0-9+\-()\s]+$/.test(out.contact) || digits.length < 7 || digits.length > 15) errors.contact = 'Please enter a contact number we can call or text.';

  out.referredBy = clean(i.referredBy, 80);
  out.company = clean(i.company, 120);
  out.position = clean(i.position, 80);
  out.address = clean(i.address, 300);

  let product = clean(i.product, 120);
  if (product === OTHER) {
    product = clean(i.productOther, 120);
    if (product.length < 2) errors.productOther = 'Please tell us what you need.';
  } else if (!product) errors.product = 'Please choose a product.';
  out.product = product;

  let material = clean(i.material, 60);
  if (material === OTHER) {
    material = clean(i.materialOther, 60);
    if (material.length < 2) errors.materialOther = 'Please tell us the material you have in mind.';
  } else if (!material) errors.material = 'Please choose a material.';
  out.material = material;

  const qty = Number(i.quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > 100000) errors.quantity = 'Please enter a quantity of 1 or more.';
  out.quantity = qty;

  out.deliveryDate = clean(i.deliveryDate, 10);
  if (out.deliveryDate) {
    const limit = new Date(today + 'T00:00:00Z'); limit.setUTCFullYear(limit.getUTCFullYear() + 3);
    if (!isRealDate(out.deliveryDate)) errors.deliveryDate = 'Please pick a valid date.';
    else if (out.deliveryDate < today) errors.deliveryDate = 'The date cannot be in the past.';
    else if (out.deliveryDate > limit.toISOString().slice(0, 10)) errors.deliveryDate = 'Please pick a nearer date.';
  }

  out.notes = clean(i.notes, 2000);
  if (i.consent !== true) errors.consent = 'Please tick the box so we can contact you about this request.';

  return { ok: Object.keys(errors).length === 0, errors, clean: out };
}

// ---------- helpers ----------
function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || 'https://www.etchsignage.com').split(',').map(s => s.trim()).filter(Boolean);
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const h = { 'Vary': 'Origin' };
  if (origin && allowedOrigins(env).includes(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type';
    h['Access-Control-Max-Age'] = '86400';
  }
  return h;
}

function respond(request, env, status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...corsHeaders(request, env) }
  });
}

function parseImage(dataUrl) {
  const m = /^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return null;
  const b64 = m[2];
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return { bytes: Math.floor(b64.length * 3 / 4) - pad };
}

async function hashIp(env, ip) {
  const data = new TextEncoder().encode(`${env.IP_SALT || 'etch-www'}:${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

async function verifyTurnstile(env, token, ip) {
  if (!token) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token), remoteip: ip || '' })
    });
    const data = await res.json();
    return data.success === true;
  } catch (e) { return false; }
}

async function uploadImage(env, dataUrl, ref) {
  if (!env.GAS_URL) return null;
  try {
    const res = await fetch(env.GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'uploadFile', data: { base64: dataUrl, fileName: 'Inquiry_' + ref, folderPath: ['www', 'Inquiries'] }, ...(env.GAS_SECRET ? { secret: env.GAS_SECRET } : {}) })
    });
    const data = await res.json();
    return data && data.fileUrl ? data.fileUrl : null;
  } catch (e) { return null; }
}

async function notifyOwner(env, c, ref) {
  if (!env.PAGE_ACCESS_TOKEN || !env.OWNER_PSID) return;
  const text = `New website quote request ${ref}\n${c.name}: ${c.product} (${c.material}) x${c.quantity}\n${c.contact}`.slice(0, 600);
  try {
    await fetch(`https://graph.facebook.com/v19.0/me/messages?access_token=${env.PAGE_ACCESS_TOKEN}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipient: { id: env.OWNER_PSID }, message: { text, metadata: 'BOT_REPLY' } })
    });
  } catch (e) { console.warn('Owner alert failed', e); }
}

// ---------- main handler ----------
async function handleInquiry(request, env, ctx) {
  const reply = (status, body) => respond(request, env, status, body);

  if (Number(request.headers.get('content-length') || 0) > MAX_BODY_BYTES) return reply(413, { success: false, message: 'Request too large.' });
  let body;
  try { body = await request.json(); } catch (e) { return reply(400, { success: false, message: 'Invalid request.' }); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return reply(400, { success: false, message: 'Invalid request.' });

  // Hidden field only bots fill in: pretend it worked, store nothing.
  if (clean(body.website, 50)) return reply(200, { success: true, id: 'INQ-' + crypto.randomUUID().slice(0, 8).toUpperCase() });

  // Visitors in the Philippines are a day ahead of UTC, so accept dates from yesterday (UTC) onward.
  const today = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const v = validateInquiry(body, { today });
  if (!v.ok) return reply(400, { success: false, errors: v.errors });

  let hasImage = false;
  if (body.image) {
    const img = parseImage(body.image);
    if (!img) return reply(400, { success: false, errors: { image: 'Please choose a PNG, JPG or WebP picture.' } });
    if (img.bytes > MAX_IMAGE_BYTES) return reply(413, { success: false, message: 'Picture too large.' });
    hasImage = true;
  }

  const ip = request.headers.get('CF-Connecting-IP') || '';
  if (env.TURNSTILE_SECRET && !(await verifyTurnstile(env, body.turnstileToken, ip))) return reply(403, { success: false, message: 'Spam check failed.' });

  const ipHash = await hashIp(env, ip);
  const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM inquiries WHERE ip_hash = ? AND created_at > datetime('now', ?)")
    .bind(ipHash, `-${RATE_WINDOW_MIN} minutes`).first();
  if (recent && Number(recent.n) >= RATE_MAX) return reply(429, { success: false, message: 'Too many requests.' });

  const id = crypto.randomUUID();
  const ref = 'INQ-' + id.slice(0, 8).toUpperCase();
  const imageUrl = hasImage ? await uploadImage(env, body.image, ref) : null;
  const c = v.clean;

  await env.DB.prepare(`INSERT INTO inquiries (id, name, email, contact, referred_by, company, position, address, product, material, quantity, delivery_date, notes, image_url, status, ip_hash, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', ?, datetime('now'))`)
    .bind(id, c.name, c.email, c.contact, c.referredBy, c.company, c.position, c.address, c.product, c.material, c.quantity, c.deliveryDate, c.notes, imageUrl, ipHash).run();

  const alert = notifyOwner(env, c, ref);
  if (ctx && ctx.waitUntil) ctx.waitUntil(alert); else await alert;

  return reply(201, { success: true, id: ref, imageSaved: !hasImage || !!imageUrl });
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    // A browser on some other website is refused. (Requests with no Origin, such as tools, still face the other checks.)
    if (origin && !allowedOrigins(env).includes(origin)) return new Response(JSON.stringify({ success: false, message: 'Not allowed.' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
    try {
      return await handleInquiry(request, env, ctx);
    } catch (e) {
      console.error('Inquiry error:', e);
      return respond(request, env, 500, { success: false, message: 'Server error.' });
    }
  }
};
