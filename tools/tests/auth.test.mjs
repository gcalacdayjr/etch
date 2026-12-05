// Auth + access-rule tests for Agent/worker/URL_API.js with a mocked D1.
// Every "denied" case here is a rule from CLAUDE.md section 7d.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let failed = 0, passed = 0;
function ok(name, condition, detail = '') {
  if (condition) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); }
}

const src = fs.readFileSync('Agent/worker/URL_API.js', 'utf8') +
  '\nexport { hashPassword, verifyPassword, signToken, verifyToken };\n';
const tmp = path.join(os.tmpdir(), `etch_auth_${process.pid}.mjs`);
fs.writeFileSync(tmp, src);
const worker = await import(tmp);
fs.unlinkSync(tmp);
const { hashPassword, verifyPassword, signToken, verifyToken } = worker;
const handler = worker.default;

// ---------- mock D1: route by SQL text ----------
function mockDb(rules = []) {
  const log = { runs: [], batches: 0 };
  const respond = (sql, args, kind) => {
    for (const r of rules) {
      if (sql.includes(r.match) && (!r.kind || r.kind === kind)) return typeof r.result === 'function' ? r.result(args) : r.result;
    }
    return kind === 'all' ? { results: [] } : null;
  };
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => respond(sql, args, 'first'),
    all: async () => respond(sql, args, 'all'),
    run: async () => { log.runs.push({ sql, args }); return { meta: { changes: 1 } }; },
  });
  return { log, prepare: (sql) => stmt(sql), batch: async () => { log.batches++; } };
}

const SECRET = 'test-secret-value';
const call = async (env, action, data = {}, token) => {
  const req = new Request('https://x.test/', { method: 'POST', body: JSON.stringify({ action, data, token }) });
  return JSON.parse(await (await handler.fetch(req, env)).text());
};

// ---------- password hashing ----------
const h = await hashPassword('s3cret!');
ok('hash has pbkdf2 format', h.startsWith('pbkdf2$100000$'));
ok('hash is salted (two hashes differ)', h !== await hashPassword('s3cret!'));
ok('correct password verifies', (await verifyPassword(h, 's3cret!')).ok === true);
ok('wrong password rejected', (await verifyPassword(h, 'nope')).ok === false);
const legacy = await verifyPassword('plain123', 'plain123');
ok('legacy plaintext still verifies and is flagged', legacy.ok && legacy.legacy);
ok('legacy wrong password rejected', !(await verifyPassword('plain123', 'x')).ok);
ok('empty stored password never verifies', !(await verifyPassword('', '')).ok && !(await verifyPassword(null, '')).ok);

// ---------- tokens ----------
const env0 = { SESSION_SECRET: SECRET };
const tok = await signToken(env0, { uid: 'u1', role: 'Agent', name: 'Ann' });
const claims = await verifyToken(env0, tok);
ok('valid token verifies', claims && claims.uid === 'u1' && claims.role === 'Agent');
ok('wrong secret rejected', (await verifyToken({ SESSION_SECRET: 'other' }, tok)) === null);
const [body, sig] = tok.split('.');
const forgedBody = Buffer.from(JSON.stringify({ uid: 'u1', role: 'Superuser', name: 'Ann', exp: claims.exp })).toString('base64url');
ok('role tampering rejected', (await verifyToken(env0, forgedBody + '.' + sig)) === null);
ok('garbage rejected', (await verifyToken(env0, 'abc')) === null && (await verifyToken(env0, undefined)) === null);
ok('no secret configured -> nothing verifies', (await verifyToken({}, tok)) === null);
const realNow = Date.now;
Date.now = () => realNow() + 8 * 24 * 3600 * 1000;
ok('expired token rejected', (await verifyToken(env0, tok)) === null);
Date.now = realNow;

// ---------- login ----------
const legacyUser = { id: 'u1', username: 'ann', name: 'Ann', password: 'plain123', role: 'Agent', status: 'Active' };
let db = mockDb([{ match: 'FROM accounts WHERE username', kind: 'all', result: { results: [legacyUser] } },
                 { match: "role = 'Agent'", kind: 'all', result: { results: [] } }]);
let r = await call({ DB: db, SESSION_SECRET: SECRET }, 'login', { username: 'ann', password: 'plain123' });
ok('login succeeds and returns a token', r.success && typeof r.token === 'string', JSON.stringify(r));
ok('response never contains the password', !JSON.stringify(r).includes('plain123'));
const upgrade = db.log.runs.find(x => x.sql.includes('UPDATE accounts SET password'));
ok('legacy plaintext password is upgraded to a hash at login', upgrade && upgrade.args[0].startsWith('pbkdf2$'));

db = mockDb([{ match: 'FROM accounts WHERE username', kind: 'all', result: { results: [legacyUser] } }]);
r = await call({ DB: db, SESSION_SECRET: SECRET }, 'login', { username: 'ann', password: 'wrong' });
ok('wrong password: no token, generic message', !r.success && !r.token && r.message === 'Invalid Credentials');
db = mockDb([]);
r = await call({ DB: db, SESSION_SECRET: SECRET }, 'login', { username: 'ghost', password: 'x' });
ok('unknown account gives the same message', !r.success && r.message === 'Invalid Credentials');
r = await call({ DB: db }, 'login', { username: 'ann', password: 'plain123' });
ok('login fails closed without SESSION_SECRET', !r.success && /SESSION_SECRET/.test(r.message));

const forceUser = { ...legacyUser, status: 'New' };
db = mockDb([{ match: 'FROM accounts WHERE username', kind: 'all', result: { results: [forceUser] } }, { match: "role = 'Agent'", kind: 'all', result: { results: [] } }]);
r = await call({ DB: db, SESSION_SECRET: SECRET }, 'login', { username: 'ann', password: 'plain123' });
ok('user who must change password gets no token', r.success && r.status === 'FORCE_CHANGE' && r.token === null);

// ---------- default deny ----------
const env = { DB: mockDb([]), SESSION_SECRET: SECRET, FINANCE_API_KEY: 'fin-key' };
for (const action of ['getDashboardData', 'getProjectLedger', 'addFixedCost', 'getStatementOfAccount', 'getCustomers', 'deleteQuotation', 'uploadLogo', 'someUnknownAction']) {
  r = await call(env, action, {});
  ok(`no token -> ${action} refused with authError`, r.success === false && r.authError === true);
}
r = await call(env, 'getDashboardData', {}, 'garbage');
ok('garbage token refused', r.authError === true);

// ---------- role rules ----------
const agentTok = await signToken(env, { uid: 'a1', role: 'Agent', name: 'Agent One' });
const superTok = await signToken(env, { uid: 's1', role: 'Superuser', name: 'Boss' });
const notAuth = (res) => res.success === false && res.message === 'Not authorized.';

for (const action of ['addFixedCost', 'updateProjectCustomer', 'uploadLogo', 'restoreQuotation', 'deleteDbCustomer']) {
  r = await call(env, action, {}, agentTok);
  ok(`Agent denied: ${action}`, notAuth(r), JSON.stringify(r));
}
r = await call(env, 'ProfessionalFinanceDashboard', {}, agentTok);
ok('Agent denied: finance feed', notAuth(r));
r = await call(env, 'ProfessionalFinanceDashboard', {});
ok('finance feed denied with no key and no token', notAuth(r));
r = await call(env, 'ProfessionalFinanceDashboard', { apiKey: 'wrong' });
ok('finance feed denied with wrong key', notAuth(r));
r = await call(env, 'ProfessionalFinanceDashboard', { apiKey: 'fin-key' });
ok('finance feed allowed with the API key', r.success === true, JSON.stringify(r));
r = await call(env, 'ProfessionalFinanceDashboard', {}, superTok);
ok('finance feed allowed for a Superuser token', r.success === true);
r = await call({ ...env, FINANCE_API_KEY: undefined }, 'ProfessionalFinanceDashboard', { apiKey: 'undefined' });
ok('finance feed: no key configured means no key works', notAuth(r));

// client-supplied role is ignored: an Agent token asking as "Superuser" gets the Agent query
const dbRole = mockDb([{ match: 'FROM projects', kind: 'all', result: { results: [] } }]);
const seen = [];
const spy = { ...dbRole, prepare: (sql) => { seen.push(sql); return dbRole.prepare(sql); } };
r = await call({ ...env, DB: spy }, 'getDashboardData', { role: 'Superuser', agentId: 's1' }, agentTok);
ok('body role/agentId ignored: Agent gets the filtered project query', seen.some(q => q.includes('main_agent_id = ?')) && !seen.includes('SELECT * FROM projects'));

// project ledger: other agent's project denied, own allowed, Superuser allowed
const proj = { id: 'p1', name: 'P1', main_agent_id: 'someone-else', co_agent_id: null, status: 'In Progress' };
const dbProj = mockDb([{ match: 'FROM projects WHERE name', kind: 'first', result: proj },
                       { match: 'FROM project_ledger', kind: 'all', result: { results: [] } }]);
r = await call({ ...env, DB: dbProj }, 'getProjectLedger', { projectName: 'P1' }, agentTok);
ok("Agent denied another agent's project ledger", notAuth(r));
r = await call({ ...env, DB: dbProj }, 'getProjectLedger', { projectName: 'P1' }, superTok);
ok('Superuser can read any project ledger', r.success === true);
const dbOwn = mockDb([{ match: 'FROM projects WHERE name', kind: 'first', result: { ...proj, main_agent_id: 'a1' } },
                      { match: 'FROM project_ledger', kind: 'all', result: { results: [] } }]);
r = await call({ ...env, DB: dbOwn }, 'getProjectLedger', { projectName: 'P1' }, agentTok);
ok('Agent can read own project ledger', r.success === true);

// ledger writes: access + owner forced to the caller
r = await call({ ...env, DB: mockDb([{ match: 'FROM projects WHERE id', kind: 'first', result: proj }]) }, 'addLedgerEntries',
  { projectId: 'p1', entries: [{ type: 'Sales', description: 'x', amount: '1' }] }, agentTok);
ok("Agent denied writing to another agent's project", notAuth(r));
const dbW = mockDb([{ match: 'FROM projects WHERE id', kind: 'first', result: { ...proj, main_agent_id: 'a1' } }]);
const binds = [];
const dbWspy = { ...dbW, prepare: (sql) => { const st = dbW.prepare(sql); return { bind: (...a) => { binds.push(a); return st.bind(...a); }, first: st.first, all: st.all, run: st.run }; } };
r = await call({ ...env, DB: dbWspy }, 'addLedgerEntries',
  { projectId: 'p1', agentId: 'someone-else', agentName: 'Fake', entries: [{ type: 'Sales', description: 'x', amount: '1' }] }, agentTok);
const insertBind = binds.find(a => a.length === 8);
ok('Agent cannot book a record to another agent (owner forced to self)', r.success && insertBind && insertBind[6] === 'a1', JSON.stringify(insertBind));

// project status / tax
r = await call({ ...env, DB: mockDb([{ match: 'FROM projects WHERE name', kind: 'first', result: proj }]) }, 'updateProjectStatus', { projectName: 'P1', status: 'Completed' }, agentTok);
ok("Agent denied changing another agent's project status", notAuth(r));
r = await call({ ...env, DB: mockDb([{ match: 'FROM projects WHERE name', kind: 'first', result: proj }]) }, 'toggleProjectTax', { projectName: 'P1', isTaxable: false }, agentTok);
ok("Agent denied toggling tax on another agent's project", notAuth(r));
r = await call({ ...env, DB: mockDb([{ match: 'FROM projects WHERE name', kind: 'first', result: { ...proj, main_agent_id: 'a1' } }]) }, 'updateProjectStatus', { projectName: 'P1', status: 'Bogus' }, agentTok);
ok('invalid project status rejected', r.success === false && /Invalid status/.test(r.message));

// quotations
const quote = { id: 'q1', quotation_number: 'Q1', prepared_by_id: 'other', status: 'Sent', customer_name: 'C' };
const dbQ = mockDb([{ match: 'FROM quotations WHERE quotation_number', kind: 'first', result: quote },
                    { match: 'FROM quotation_items', kind: 'all', result: { results: [] } },
                    { match: 'FROM accounts WHERE id', kind: 'first', result: { id: 'a1', password: await hashPassword('pw'), role: 'Agent' } }]);
r = await call({ ...env, DB: dbQ }, 'getQuotationDetail', { qNumber: 'Q1' }, agentTok);
ok("Agent denied another agent's quotation detail", notAuth(r));
r = await call({ ...env, DB: dbQ }, 'deleteQuotation', { qNumber: 'Q1', pass: 'pw' }, agentTok);
ok("Agent denied deleting another agent's quotation", notAuth(r));
r = await call({ ...env, DB: dbQ }, 'updateQuotationStatus', { qNumber: 'Q1', status: 'Approved' }, agentTok);
ok("Agent denied changing another agent's quotation status", notAuth(r));
r = await call({ ...env, DB: dbQ }, 'editQuotation', { qNumber: 'Q1', customerName: 'x', itemDescription: [], quantity: [], unitCost: [] }, agentTok);
ok("Agent denied editing another agent's quotation", notAuth(r));
const ownApproved = { ...quote, prepared_by_id: 'a1', status: 'Approved' };
r = await call({ ...env, DB: mockDb([{ match: 'FROM quotations WHERE quotation_number', kind: 'first', result: ownApproved }]) }, 'updateQuotationStatus', { qNumber: 'Q1', status: 'Rejected' }, agentTok);
ok('Agent cannot change an Approved quotation, even their own', r.success === false && /Superuser/.test(r.message));
const ownQuote = { ...quote, prepared_by_id: 'a1' };
const dbOwnQ = mockDb([{ match: 'FROM quotations WHERE quotation_number', kind: 'first', result: ownQuote },
                       { match: 'FROM accounts WHERE id', kind: 'first', result: { id: 'a1', password: await hashPassword('pw') } }]);
r = await call({ ...env, DB: dbOwnQ }, 'deleteQuotation', { qNumber: 'Q1', pass: 'bad' }, agentTok);
ok('delete quotation: wrong password refused', r.success === false && r.message === 'Incorrect Password.');
r = await call({ ...env, DB: dbOwnQ }, 'deleteQuotation', { qNumber: 'Q1', pass: 'pw' }, agentTok);
ok('delete own quotation with the right password works', r.success === true);

// statement of account: Agents only see their own projects
const soaRows = [{ project_id: 'p1', project_name: 'Mine', main_agent_id: 'a1', co_agent_id: null, due_date: '2030-01-01' },
                 { project_id: 'p2', project_name: 'Theirs', main_agent_id: 'zz', co_agent_id: null, due_date: '2030-01-01' }];
const dbSoa = mockDb([{ match: "WHERE p.status = 'Delivered'", kind: 'all', result: { results: soaRows } },
                      { match: 'FROM project_ledger', kind: 'all', result: { results: [
                        { project_id: 'p1', type: 'Sales', amount: 100 }, { project_id: 'p2', type: 'Sales', amount: 100 }] } }]);
r = await call({ ...env, DB: dbSoa }, 'getStatementOfAccount', {}, agentTok);
ok('Agent SOA lists only own projects', r.success && r.data.length === 1 && r.data[0].project_id === 'p1', JSON.stringify(r));
r = await call({ ...env, DB: dbSoa }, 'getStatementOfAccount', {}, superTok);
ok('Superuser SOA lists all projects', r.success && r.data.length === 2);

// createProject: Agent forced to be main agent
const bindsP = [];
const dbP = mockDb([]);
const dbPspy = { ...dbP, prepare: (sql) => { const st = dbP.prepare(sql); return { bind: (...a) => { if (sql.includes('INSERT INTO projects')) bindsP.push(a); return st.bind(...a); }, first: st.first, all: st.all, run: st.run }; } };
r = await call({ ...env, DB: dbPspy }, 'createProject', { projectName: 'New', mainAgentId: 'someone-else', mainAgent: 'Fake' }, agentTok);
ok('Agent cannot create a project owned by someone else', r.success && bindsP[0][3] === 'a1', JSON.stringify(bindsP[0]));

// password change
const dbPw = mockDb([{ match: 'FROM accounts WHERE id', kind: 'first', result: { id: 'a1', password: await hashPassword('oldpw1') } }]);
r = await call({ ...env, DB: dbPw }, 'updateAccountPassword', { oldPass: 'wrong', newPass: 'newpass1' }, agentTok);
ok('password change: wrong current password refused', r.success === false);
r = await call({ ...env, DB: dbPw }, 'updateAccountPassword', { oldPass: 'oldpw1', newPass: '123' }, agentTok);
ok('password change: too short refused', r.success === false && /at least/.test(r.message));
r = await call({ ...env, DB: dbPw }, 'updateAccountPassword', { oldPass: 'oldpw1', newPass: 'newpass1' }, agentTok);
const stored = dbPw.log.runs.find(x => x.sql.includes('UPDATE accounts SET password'));
ok('password change stores a hash, not plaintext', r.success && stored && stored.args[0].startsWith('pbkdf2$'));

// session refresh
const dbS = mockDb([{ match: 'FROM accounts WHERE id', kind: 'first', result: { ...legacyUser, id: 'a1', role: 'Agent' } },
                    { match: "role = 'Agent'", kind: 'all', result: { results: [] } }]);
r = await call({ ...env, DB: dbS }, 'getSession', {}, agentTok);
ok('getSession returns a fresh token for a valid session', r.success && typeof r.token === 'string');
r = await call({ ...env, DB: dbS }, 'getSession', {}, 'garbage');
ok('getSession with a bad token reports authError', r.success === false && r.authError === true);
const demoted = { ...legacyUser, id: 's1', role: 'Agent' };
r = await call({ ...env, DB: mockDb([{ match: 'FROM accounts WHERE id', kind: 'first', result: demoted }, { match: "role = 'Agent'", kind: 'all', result: { results: [] } }]) }, 'getSession', {}, superTok);
ok('getSession re-reads the role from the database (demotion takes effect)', r.success && r.role === 'Agent');

// ---------- shared Apps Script calls carry the shared secret ----------
{
  const calls = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => { calls.push({ url: String(url), body: JSON.parse(opts.body) }); return { json: async () => ({ success: true, fileUrl: 'https://drive.test/f/1' }) }; };
  const logoDb = mockDb([]);
  const logo = (extra) => call({ ...env, DB: logoDb, GAS_URL: 'https://gas.test/exec', ...extra }, 'uploadLogo', { key: 'logo1_url', image: 'data:image/png;base64,AAAA' }, superTok);
  r = await logo({});
  ok('file calls work without a secret while GAS_SECRET is not configured', r.success === true && calls[0].url === 'https://gas.test/exec' && calls[0].body.secret === undefined);
  r = await logo({ GAS_SECRET: 'shared-secret' });
  ok('once GAS_SECRET is configured it is sent with every file call', r.success === true && calls[1].body.secret === 'shared-secret' && calls[1].body.action === 'uploadFile');
  globalThis.fetch = realFetch;
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
