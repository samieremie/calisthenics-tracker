import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { openDatabaseAsync } from 'expo-sqlite';
import * as schema from './schema';

export type AppDb = ExpoSQLiteDatabase<typeof schema>;

let instance: AppDb | null = null;

/**
 * Opens the database once, before any screen renders. It has to be awaited because
 * the web preview's SQLite worker isn't ready for synchronous calls until then.
 */
export async function openDb(): Promise<AppDb> {
  if (instance) return instance;
  // The change listener is what lets useLiveQuery refresh screens after a write.
  const sqlite = await openDatabaseAsync('calisthenics.db', { enableChangeListener: true });
  await sqlite.execAsync('PRAGMA foreign_keys = ON;');
  instance = drizzle(sqlite, { schema });
  return instance;
}

/** The open database. Screens only render after openDb() has finished in the root layout. */
export function getDb(): AppDb {
  if (!instance) throw new Error('getDb() called before openDb() finished');
  return instance;
}
