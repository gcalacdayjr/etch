// Unit tests: browser helpers (globals.js) and Worker handlers with a mocked D1.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let failed = 0, passed = 0;
function ok(name, condition, detail = '') {
  if (condition) { passed++; }
  else { failed++; console.log(`FAIL ${name} ${detail}`); }
}

// ---------- helpers from Agent/js/globals.js ----------
const g = fs.readFileSync('Agent/js/globals.js', 'utf8');
const helperSrc = g.slice(g.indexOf('function escapeHtml'), g.indexOf('// Helper: get agent UUID'));
const { escapeHtml, jsAttr, parseDbDate, localDateStr } = new Function(
  helperSrc + '; return { escapeHtml, jsAttr, parseDbDate, localDateStr };')();

ok('escapeHtml escapes tags and quotes', escapeHtml('<b onclick="x">O\'Brien & Co</b>') === '&lt;b onclick=&quot;x&quot;&gt;O&#39;Brien &amp; Co&lt;/b&gt;');
ok('escapeHtml null -> empty', escapeHtml(null) === '' && escapeHtml(undefined) === '');
const decoded = jsAttr('a\'b"c').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
ok('jsAttr decodes to a valid JS string literal', JSON.parse(decoded) === 'a\'b"c');
ok('parseDbDate treats D1 timestamp as UTC', parseDbDate('2026-11-30 20:00:00').toISOString() === '2026-11-30T20:00:00.000Z');
ok('parseDbDate leaves ISO strings alone', parseDbDate('2026-11-30T20:00:00Z').toISOString() === '2026-11-30T20:00:00.000Z');
ok('localDateStr pads', localDateStr(new Date(2026, 0, 5)) === '2026-01-05');

// ---------- Worker handlers with a mocked D1 ----------
const workerSrc = fs.readFileSync('Agent/worker/URL_API.js', 'utf8') +
  '\nexport { handleAddLedgerEntries, handleProcessForm, handleGetDashboardData };\n';
const tmp = path.join(os.tmpdir(), `etch_worker_${process.pid}.mjs`);
fs.writeFileSync(tmp, workerSrc);
const { handleAddLedgerEntries, handleProcessForm, handleGetDashboardData } = await import(tmp);
fs.unlinkSync(tmp);

function mockDb({ failFirstBatch = false, tables = {} } = {}) {
  const log = { batchSizes: [], batchCalls: 0 };
  const rowsFor = (sql) => {
    if (sql.includes('FROM project_ledger')) return tables.ledger || [];
    if (sql.includes('FROM projects')) return tables.projects || [];
    if (sql.includes('FROM customers')) return tables.customers || [];
    return [];
  };
  const stmt = (sql, args = []) => ({
    sql, args,
    bind: (...a) => stmt(sql, a),
    first: async () => (sql.includes('COUNT') ? { cnt: 0 } : (sql.includes('FROM projects WHERE id') ? { id: 'p', main_agent_id: '1', co_agent_id: null } : null)),
    all: async () => ({ results: rowsFor(sql) }),
    run: async () => ({ meta: { changes: 1 } }),
  });
  return {
    log,
    prepare: (sql) => stmt(sql),
    async batch(list) {
      log.batchCalls++;
      if (failFirstBatch && log.batchCalls === 1) throw new Error('UNIQUE constraint failed: quotations.quotation_number');
      log.batchSizes.push(list.length);
    },
  };
}

// atomic ledger entries
const auth = { uid: '1', role: 'Superuser', name: 'a' };
let db = mockDb();
let r = await handleAddLedgerEntries(db, {}, { projectId: 'p', projectName: 'n', agentName: 'a', agentId: '1',
  entries: [{ type: 'Expense', description: 'x', amount: '10', isAbono: true, abonoAmount: '5' },
            { type: 'Sales', description: 'y', amount: '20' }] }, auth);
ok('ledger entries saved in ONE batch (expense+abono+sale = 3 rows)', r.success && db.log.batchCalls === 1 && db.log.batchSizes[0] === 3, JSON.stringify(r));

db = mockDb();
r = await handleAddLedgerEntries(db, {}, { projectId: 'p', entries: [{ type: 'Bogus', description: 'x', amount: '1' }] }, auth);
ok('ledger entries: invalid type rejected, nothing written', !r.success && db.log.batchCalls === 0);
r = await handleAddLedgerEntries(db, {}, { projectId: 'p', entries: [{ type: 'Sales', description: 'x', amount: 'abc' }] }, auth);
ok('ledger entries: invalid amount rejected', !r.success && db.log.batchCalls === 0);
r = await handleAddLedgerEntries(db, {}, { projectId: 'p', entries: [] }, auth);
ok('ledger entries: empty list rejected', !r.success);
r = await handleAddLedgerEntries(db, {}, { projectId: 'p', entries: [
  { type: 'Sales', description: 'ok', amount: '5' }, { type: 'Sales', description: '', amount: '5' }] }, auth);
ok('ledger entries: one bad row blocks the whole batch', !r.success && db.log.batchCalls === 0);

// quotation number collision retry
db = mockDb({ failFirstBatch: true });
r = await handleProcessForm(db, { customerName: 'Acme', itemDescription: ['a', 'b'], quantity: ['1', '2'], unitCost: ['3', '4'], preparedBy: 'u', preparedById: '1' });
ok('quotation retries after a UNIQUE collision and gets the next number', r.success && db.log.batchCalls === 2 && /0002$/.test(r.quotationNumber), JSON.stringify(r));
ok('quotation + 2 items saved in one batch (3 statements)', db.log.batchSizes[0] === 3);

// fixed costs are superuser-only (denied case)
const tables = {
  projects: [{ id: 'p1', name: 'P1', main_agent_id: 'a1', customer_id: null }],
  customers: [],
  ledger: [{ id: 'l1', project_id: 'GLOBAL', type: 'FixedCost', amount: 100, description: 'Rent', created_at: '2026-11-01 00:00:00' },
           { id: 'l2', project_id: 'p1', type: 'Sales', amount: 50, created_at: '2026-11-02 00:00:00' }],
};
let d = await handleGetDashboardData(mockDb({ tables }), { agentId: 'a1', role: 'Agent' });
ok('Agent does NOT receive global fixed costs', d.success && d.data.fixedCosts.length === 0);
d = await handleGetDashboardData(mockDb({ tables }), { agentId: 'su', role: 'Superuser' });
ok('Superuser receives global fixed costs', d.success && d.data.fixedCosts.length === 1);

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
