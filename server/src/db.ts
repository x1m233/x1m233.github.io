import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** 去掉了 0/O、1/I 等容易抄错的字符，共 32 个字符 */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface SaveRow {
  payload: string;
  createdAt: number;
}

export interface SaveDb {
  createSave(payload: string): string;
  getSave(code: string): SaveRow | null;
  close(): void;
}

function generateCode(): string {
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i++) code += ALPHABET[bytes[i]! & 31];
  return code;
}

export function openDb(file: string): SaveDb {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    CREATE TABLE IF NOT EXISTS cloud_saves (
      code TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  const insertStmt = db.prepare('INSERT INTO cloud_saves (code, payload, created_at) VALUES (?, ?, ?)');
  const selectStmt = db.prepare('SELECT payload, created_at FROM cloud_saves WHERE code = ?');

  return {
    createSave(payload: string): string {
      for (let attempt = 0; attempt < 20; attempt++) {
        const code = generateCode();
        try {
          insertStmt.run(code, payload, Date.now());
          return code;
        } catch (e) {
          const msg = (e as Error).message || '';
          if (msg.includes('UNIQUE') || msg.includes('constraint')) continue;
          throw e;
        }
      }
      throw new Error('无法生成唯一存档码');
    },
    getSave(code: string): SaveRow | null {
      const row = selectStmt.get(code) as { payload?: unknown; created_at?: unknown } | undefined;
      if (!row || typeof row.payload !== 'string') return null;
      return { payload: row.payload, createdAt: Number(row.created_at ?? 0) };
    },
    close(): void {
      db.close();
    },
  };
}
