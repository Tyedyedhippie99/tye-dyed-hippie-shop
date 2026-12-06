import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function previewDatabase(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(directory, 'orders.sqlite'));
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  db.exec(readFileSync(join(import.meta.dirname, 'schema.sql'), 'utf8'));
  db.exec(`CREATE TABLE IF NOT EXISTS preview_mail (
    message_id TEXT PRIMARY KEY, details TEXT NOT NULL, created_at INTEGER NOT NULL
  )`);

  function prepare(sql) {
    const statement = db.prepare(sql);
    const bind = (...inputs) => {
      const params = inputs.map(value => value instanceof ArrayBuffer ? new Uint8Array(value) : value);
      return {
        first: async () => statement.get(...params) || null,
        all: async () => ({ results: statement.all(...params) }),
        run: () => ({ meta: statement.run(...params) }),
      };
    };
    return { bind, ...bind() };
  }

  return {
    database: {
      prepare,
      async batch(statements) {
        db.exec('BEGIN IMMEDIATE');
        try {
          const steps = statements.map(statement => statement.run());
          db.exec('COMMIT');
          return steps;
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
      },
    },
    async captureEmail(message, key) {
      db.prepare('INSERT OR IGNORE INTO preview_mail VALUES (?, ?, ?)').run(key, JSON.stringify(message), Date.now());
      return key;
    },
  };
}
