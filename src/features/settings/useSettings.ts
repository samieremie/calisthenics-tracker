import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';
import { getDb } from '@/db/client';
import { settings } from '@/db/schema';
import { parseSettings, type AppSettings } from '@/domain/settings';

export function useSettings(): AppSettings {
  const { data } = useLiveQuery(getDb().select().from(settings));
  return useMemo(() => parseSettings(data), [data]);
}
