// The Cloudflare config files that make "deploy from GitHub" work (see docs/DEPLOY.md).
import fs from 'node:fs';

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };
const jsonc = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, ''));

const portalApi = jsonc('Agent/worker/wrangler.jsonc');
const wwwApi = jsonc('www/worker/wrangler.jsonc');
const portalSite = jsonc('Agent/wrangler.jsonc');
const wwwSite = jsonc('www/wrangler.jsonc');
const bot = fs.readFileSync('ai-messenger-bot/wrangler.toml', 'utf8');

// names must equal the Worker names in the dashboard (Cloudflare refuses a Git build otherwise)
ok('names: agent-api, etch-www-api, etch-portal, etch-website, etch-auto-reply', portalApi.name === 'agent-api' && wwwApi.name === 'etch-www-api' && portalSite.name === 'etch-portal' && wwwSite.name === 'etch-website' && /name = ['"]etch-auto-reply['"]/.test(bot));
ok('names are all different', new Set([portalApi.name, wwwApi.name, portalSite.name, wwwSite.name]).size === 4);

// the two API Workers use the same database under the name the code reads
const dbOf = (c) => (c.d1_databases || []).find(d => d.binding === 'DB');
ok('both API Workers bind D1 as DB', !!dbOf(portalApi) && !!dbOf(wwwApi));
ok('both API Workers bind the SAME database (the website reads the portal\'s accounts and app_config)', dbOf(portalApi).database_id === dbOf(wwwApi).database_id && dbOf(portalApi).database_name === dbOf(wwwApi).database_name);
ok('the code reads env.DB (not another binding name)', /env\.DB\b/.test(fs.readFileSync('Agent/worker/URL_API.js', 'utf8')) && /env\.DB\b/.test(fs.readFileSync('www/worker/inquiry-api.js', 'utf8')));

// entry points exist next to their config
ok('API entry points exist', fs.existsSync('Agent/worker/' + portalApi.main) && fs.existsSync('www/worker/' + wwwApi.main));

// the website API
ok('website API: custom domain api.etchsignage.com', (wwwApi.routes || []).some(r => r.pattern === 'api.etchsignage.com' && r.custom_domain === true));
const origins = String(wwwApi.vars && wwwApi.vars.ALLOWED_ORIGINS).split(',');
ok('website API: ALLOWED_ORIGINS has the live address (www), the bare domain and the test address', ['https://www.etchsignage.com', 'https://etchsignage.com', 'https://test.etchsignage.com'].every(o => origins.includes(o)));
ok('website API: allowed origins are https and exact (no wildcard)', String(wwwApi.vars.ALLOWED_ORIGINS).split(',').every(o => /^https:\/\/[a-z0-9.-]+$/.test(o)));
ok('website API: no secret value is kept in the file (secrets are set in the dashboard)', !Object.keys(wwwApi.vars || {}).some(k => /SECRET|TOKEN|KEY|SALT|GAS/i.test(k)) && !/SECRET|keep_vars/.test(JSON.stringify(portalApi.vars || {})));

// the two sites
for (const [label, dir, cfg, expect404] of [['portal site', 'Agent', portalSite, false], ['website', 'www', wwwSite, true]]) {
  ok(`${label}: serves its own folder`, cfg.assets && cfg.assets.directory === '.' && fs.existsSync(`${dir}/index.html`));
  ok(`${label}: has no Worker script of its own (static files only)`, !cfg.main);
  const ignore = fs.readFileSync(`${dir}/.assetsignore`, 'utf8').split('\n').map(l => l.trim());
  ok(`${label}: the worker/ folder and the config files are NOT published`, ['worker/', 'wrangler.jsonc', 'README.md'].every(x => ignore.includes(x)));
  if (expect404) ok(`${label}: unknown addresses show 404.html`, cfg.assets.not_found_handling === '404-page' && fs.existsSync(`${dir}/404.html`));
}

// nothing in a published folder should expose server code or SQL
const published = (dir) => fs.readdirSync(dir).filter(f => !['worker', 'wrangler.jsonc', 'README.md', '.assetsignore'].includes(f));
ok('what the portal site publishes has no server code or SQL at its top level', published('Agent').every(f => !/\.(sql|toml)$/.test(f) && f !== 'worker'));
ok('what the website publishes has no server code or SQL at its top level', published('www').every(f => !/\.(sql|toml)$/.test(f) && f !== 'worker'));

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
