// Local JSON-file store for running ComplyHub II on your own computer (Node.js).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function jsonStore(file) {
  mkdirSync(dirname(file), { recursive: true });
  let db = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const save = () => writeFileSync(file, JSON.stringify(db, null, 1));
  const col = (c) => (db[c] ||= {});

  return {
    async list(c) {
      return Object.values(col(c)).sort((a, b) => String(b._updated || '').localeCompare(String(a._updated || ''))).map(strip);
    },
    async get(c, id) {
      const v = col(c)[id];
      return v ? strip(v) : null;
    },
    async put(c, id, obj) {
      col(c)[id] = { ...obj, _updated: new Date().toISOString() };
      save();
      return obj;
    },
    async putMany(c, items) {
      const now = new Date().toISOString();
      for (const o of items) col(c)[o.id] = { ...o, _updated: now };
      save();
    },
    async del(c, id) {
      delete col(c)[id];
      save();
    },
    async clear(c) {
      if (c) delete db[c];
      else db = {};
      save();
    },
  };
}

function strip(v) {
  const { _updated, ...rest } = v;
  return rest;
}
