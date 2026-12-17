// A tiny stand-in for Cloudflare D1 built on SQLite (node:sqlite), so Worker tests can run the REAL SQL.
// Supports what the Workers use: prepare().bind().all() / first() / run(), and batch() (atomic, rolls back on error).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');

export function newDatabase() { return new DatabaseSync(':memory:'); }

export function d1(db) {
  const make = (stmt, args) => ({
    bind: (...a) => make(stmt, a),
    all: async () => ({ results: stmt.all(...args) }),
    first: async () => stmt.get(...args) || null,
    run: async () => { const r = stmt.run(...args); return { meta: { changes: Number(r.changes) } }; },
  });
  return {
    prepare: (sql) => make(db.prepare(sql), []),
    async batch(list) {
      db.exec('BEGIN');
      try { for (const s of list) await s.run(); db.exec('COMMIT'); }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}
