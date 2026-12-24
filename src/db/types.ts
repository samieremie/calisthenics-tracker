import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type * as schema from './schema';

/**
 * Repositories accept this type so the same code runs on expo-sqlite in the app and on sql.js in
 * tests. Both are synchronous drivers, which is what lets several writes share a transaction.
 */
export type Db = BaseSQLiteDatabase<'sync', any, typeof schema>;
