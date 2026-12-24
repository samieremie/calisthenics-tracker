import { asc, desc, eq } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { getDb } from '@/db/client';
import { getLastPerformance, type SessionSet } from '@/db/repositories/sessions';
import { exercises, sessionExercises, sessions, sessionSets } from '@/db/schema';

/** All exercises by ID, including archived ones that past workouts still refer to. */
export function useExerciseMap() {
  const { data } = useLiveQuery(getDb().select().from(exercises));
  return useMemo(() => new Map(data.map((exercise) => [exercise.id, exercise])), [data]);
}

// useLiveQuery only watches a query's main table, so each table gets its own query.
export function useSessionData(sessionId: string) {
  const db = getDb();
  const sessionRows = useLiveQuery(db.select().from(sessions).where(eq(sessions.id, sessionId)), [
    sessionId,
  ]);
  const entries = useLiveQuery(
    db
      .select()
      .from(sessionExercises)
      .where(eq(sessionExercises.sessionId, sessionId))
      .orderBy(asc(sessionExercises.position)),
    [sessionId],
  );
  const setRows = useLiveQuery(
    db
      .select({ set: sessionSets })
      .from(sessionSets)
      .innerJoin(sessionExercises, eq(sessionSets.sessionExerciseId, sessionExercises.id))
      .where(eq(sessionExercises.sessionId, sessionId))
      .orderBy(asc(sessionSets.position)),
    [sessionId],
  );

  const setsByEntry = useMemo(() => {
    const grouped = new Map<string, SessionSet[]>();
    for (const { set } of setRows.data) {
      const list = grouped.get(set.sessionExerciseId);
      if (list) list.push(set);
      else grouped.set(set.sessionExerciseId, [set]);
    }
    return grouped;
  }, [setRows.data]);

  return {
    session: sessionRows.data[0],
    loaded: sessionRows.updatedAt !== undefined,
    entries: entries.data,
    setsByEntry,
  };
}

export function useActiveSession() {
  const { data } = useLiveQuery(
    getDb().select().from(sessions).where(eq(sessions.status, 'in_progress')),
  );
  return data[0];
}

export function useRecentSessions(limit: number) {
  const { data } = useLiveQuery(
    getDb()
      .select()
      .from(sessions)
      .where(eq(sessions.status, 'completed'))
      .orderBy(desc(sessions.startedAt))
      .limit(limit),
    [limit],
  );
  return data;
}

export function useLastPerformance(exerciseId: string, sessionId: string) {
  const [result, setResult] = useState<{ key: string; sets: SessionSet[] } | null>(null);
  const key = `${exerciseId}|${sessionId}`;
  useEffect(() => {
    let active = true;
    getLastPerformance(getDb(), exerciseId, sessionId).then((sets) => {
      if (active) setResult({ key, sets });
    });
    return () => {
      active = false;
    };
  }, [exerciseId, sessionId, key]);
  const current = result?.key === key ? result : null;
  return { loaded: current !== null, sets: current?.sets ?? [] };
}
