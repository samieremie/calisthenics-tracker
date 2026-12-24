import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type * as schema from './schema';

/**
 * Repositories accept this type so the same code runs on expo-sqlite in the app
 * and on sql.js in tests. Always `await` queries: the drivers differ underneath.
 */
export type Db = BaseSQLiteDatabase<'sync' | 'async', any, typeof schema>;
