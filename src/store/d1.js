// Cloudflare D1 store. Same interface as the local JSON store.
// One generic table keeps the first milestone flexible; modules can get their own
// tables later without changing the store interface.

export function d1Store(db) {
  let ready = null;
  const init = () =>
    (ready ||= db.prepare(
      'CREATE TABLE IF NOT EXISTS records (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, updated TEXT NOT NULL, PRIMARY KEY (col, id))'
    ).run());

  return {
    async list(col) {
      await init();
      const { results } = await db.prepare('SELECT data FROM records WHERE col = ? ORDER BY updated DESC').bind(col).all();
      return results.map((r) => JSON.parse(r.data));
    },
    async get(col, id) {
      await init();
      const r = await db.prepare('SELECT data FROM records WHERE col = ? AND id = ?').bind(col, id).first();
      return r ? JSON.parse(r.data) : null;
    },
    async put(col, id, obj) {
      await init();
      await db.prepare('INSERT OR REPLACE INTO records (col, id, data, updated) VALUES (?, ?, ?, ?)')
        .bind(col, id, JSON.stringify(obj), new Date().toISOString()).run();
      return obj;
    },
    async putMany(col, items) {
      await init();
      const now = new Date().toISOString();
      const stmt = db.prepare('INSERT OR REPLACE INTO records (col, id, data, updated) VALUES (?, ?, ?, ?)');
      for (let i = 0; i < items.length; i += 50) {
        await db.batch(items.slice(i, i + 50).map((o) => stmt.bind(col, o.id, JSON.stringify(o), now)));
      }
    },
    async del(col, id) {
      await init();
      await db.prepare('DELETE FROM records WHERE col = ? AND id = ?').bind(col, id).run();
    },
    async clear(col) {
      await init();
      if (col) await db.prepare('DELETE FROM records WHERE col = ?').bind(col).run();
      else await db.prepare('DELETE FROM records').run();
    },
  };
}
