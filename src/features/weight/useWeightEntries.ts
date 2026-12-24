import { asc } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { getDb } from '@/db/client';
import { weightEntries } from '@/db/schema';

export function useWeightEntries() {
  const { data } = useLiveQuery(
    getDb().select().from(weightEntries).orderBy(asc(weightEntries.localDate)),
  );
  return data;
}
