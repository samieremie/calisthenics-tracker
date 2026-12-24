import path from 'node:path';
import { drizzle } from 'drizzle-orm/sql-js';
import { migrate } from 'drizzle-orm/sql-js/migrator';
import initSqlJs from 'sql.js';
import * as schema from '@/db/schema';
import type { Db } from '@/db/types';

/** A fresh in-memory database built from the real generated migration files. */
export async function createTestDb(): Promise<{ db: Db; close: () => void }> {
  const SQL = await initSqlJs();
  const raw = new SQL.Database();
  raw.run('PRAGMA foreign_keys = ON;');
  const db = drizzle(raw, { schema });
  migrate(db, { migrationsFolder: path.join(__dirname, '../../drizzle') });
  return { db: db as unknown as Db, close: () => raw.close() };
}
