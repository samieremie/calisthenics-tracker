import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { toLocalDate } from '@/domain/dates';
import type { LoggedSet } from '@/domain/workout';
import { newId } from '../ids';
import { advanceEnrollment } from './programs';
import { sessionExercises, sessions, sessionSets } from '../schema';
import type { Db } from '../types';

export type Session = typeof sessions.$inferSelect;
export type SessionExercise = typeof sessionExercises.$inferSelect;
export type SessionSet = typeof sessionSets.$inferSelect;

export async function getActiveSession(db: Db): Promise<Session | null> {
  const rows = await db.select().from(sessions).where(eq(sessions.status, 'in_progress'));
  return rows[0] ?? null;
}

/** Only one workout runs at a time, so starting while one is open returns that one. */
export async function startQuickSession(db: Db, now: Date = new Date()): Promise<string> {
  const active = await getActiveSession(db);
  if (active) return active.id;
  const id = newId();
  await db.insert(sessions).values({
    id,
    title: 'Quick workout',
    localDate: toLocalDate(now),
    startedAt: now.toISOString(),
    status: 'in_progress',
  });
  return id;
}

export async function addExerciseToSession(
  db: Db,
  sessionId: string,
  exerciseId: string,
): Promise<string> {
  const existing = await db
    .select({ position: sessionExercises.position })
    .from(sessionExercises)
    .where(eq(sessionExercises.sessionId, sessionId))
    .orderBy(desc(sessionExercises.position))
    .limit(1);
  const id = newId();
  await db.insert(sessionExercises).values({
    id,
    sessionId,
    exerciseId,
    position: (existing[0]?.position ?? -1) + 1,
  });
  return id;
}

/** Replaces an exercise in place. Refused once it has logged sets, so results can't change exercise. */
export async function swapSessionExercise(
  db: Db,
  sessionExerciseId: string,
  exerciseId: string,
): Promise<boolean> {
  const sets = await db
    .select({ id: sessionSets.id })
    .from(sessionSets)
    .where(eq(sessionSets.sessionExerciseId, sessionExerciseId))
    .limit(1);
  if (sets.length > 0) return false;
  await db
    .update(sessionExercises)
    .set({ exerciseId })
    .where(eq(sessionExercises.id, sessionExerciseId));
  return true;
}

/** Removes an exercise and any sets logged for it. */
export async function removeSessionExercise(db: Db, sessionExerciseId: string): Promise<void> {
  await db.delete(sessionExercises).where(eq(sessionExercises.id, sessionExerciseId));
}

/** Moves an exercise one place earlier or later. Does nothing at either end of the list. */
export async function moveSessionExercise(
  db: Db,
  sessionExerciseId: string,
  direction: 'up' | 'down',
): Promise<void> {
  const [target] = await db
    .select()
    .from(sessionExercises)
    .where(eq(sessionExercises.id, sessionExerciseId));
  if (!target) return;
  const ordered = await db
    .select()
    .from(sessionExercises)
    .where(eq(sessionExercises.sessionId, target.sessionId))
    .orderBy(asc(sessionExercises.position));
  const index = ordered.findIndex((row) => row.id === sessionExerciseId);
  const neighbour = ordered[index + (direction === 'up' ? -1 : 1)];
  if (!neighbour) return;
  await db
    .update(sessionExercises)
    .set({ position: neighbour.position })
    .where(eq(sessionExercises.id, target.id));
  await db
    .update(sessionExercises)
    .set({ position: target.position })
    .where(eq(sessionExercises.id, neighbour.id));
}

/** Saved as soon as it's logged, so closing or crashing the app can't lose it. */
export async function logSet(
  db: Db,
  sessionExerciseId: string,
  set: LoggedSet,
  now: Date = new Date(),
): Promise<string> {
  const existing = await db
    .select({ position: sessionSets.position })
    .from(sessionSets)
    .where(eq(sessionSets.sessionExerciseId, sessionExerciseId))
    .orderBy(desc(sessionSets.position))
    .limit(1);
  const id = newId();
  await db.insert(sessionSets).values({
    ...set,
    id,
    sessionExerciseId,
    position: (existing[0]?.position ?? -1) + 1,
    completedAt: now.toISOString(),
  });
  return id;
}

export async function updateSet(db: Db, setId: string, set: LoggedSet): Promise<void> {
  await db.update(sessionSets).set(set).where(eq(sessionSets.id, setId));
}

export async function deleteSet(db: Db, setId: string): Promise<void> {
  await db.delete(sessionSets).where(eq(sessionSets.id, setId));
}

export async function listSessionSets(db: Db, sessionId: string): Promise<SessionSet[]> {
  const rows = await db
    .select({ set: sessionSets })
    .from(sessionSets)
    .innerJoin(sessionExercises, eq(sessionSets.sessionExerciseId, sessionExercises.id))
    .where(eq(sessionExercises.sessionId, sessionId))
    .orderBy(asc(sessionExercises.position), asc(sessionSets.position));
  return rows.map((row) => row.set);
}

/** Finishing a program workout also moves that program on to its next day. */
export async function finishSession(
  db: Db,
  sessionId: string,
  now: Date = new Date(),
): Promise<void> {
  db.transaction((tx) => {
    const session = tx.select().from(sessions).where(eq(sessions.id, sessionId)).get();
    if (!session || session.status !== 'in_progress') return;
    tx.update(sessions)
      .set({ status: 'completed', endedAt: now.toISOString() })
      .where(eq(sessions.id, sessionId))
      .run();
    if (session.enrollmentId && session.programDayId) {
      advanceEnrollment(tx, session.enrollmentId, session.programDayId, toLocalDate(now));
    }
  });
}

export async function discardSession(
  db: Db,
  sessionId: string,
  now: Date = new Date(),
): Promise<void> {
  await db
    .update(sessions)
    .set({ status: 'discarded', endedAt: now.toISOString() })
    .where(and(eq(sessions.id, sessionId), eq(sessions.status, 'in_progress')));
}

export async function saveSessionReview(
  db: Db,
  sessionId: string,
  review: { effort: number | null; notes: string | null },
): Promise<void> {
  await db
    .update(sessions)
    .set({ effort: review.effort, notes: review.notes?.trim() || null })
    .where(eq(sessions.id, sessionId));
}

/** Sets from the latest completed session with this exercise, excluding the given session. */
export async function getLastPerformance(
  db: Db,
  exerciseId: string,
  excludeSessionId: string,
): Promise<SessionSet[]> {
  const rows = await db
    .select({ sessionExerciseId: sessionExercises.id, sessionId: sessions.id })
    .from(sessionExercises)
    .innerJoin(sessions, eq(sessionExercises.sessionId, sessions.id))
    .innerJoin(sessionSets, eq(sessionSets.sessionExerciseId, sessionExercises.id))
    .where(
      and(
        eq(sessionExercises.exerciseId, exerciseId),
        eq(sessions.status, 'completed'),
        ne(sessions.id, excludeSessionId),
      ),
    )
    .orderBy(desc(sessions.startedAt))
    .limit(1);
  const latest = rows[0];
  if (!latest) return [];

  const sameSession = await db
    .select({ id: sessionExercises.id })
    .from(sessionExercises)
    .where(
      and(
        eq(sessionExercises.sessionId, latest.sessionId),
        eq(sessionExercises.exerciseId, exerciseId),
      ),
    );
  return db
    .select()
    .from(sessionSets)
    .where(
      inArray(
        sessionSets.sessionExerciseId,
        sameSession.map((row) => row.id),
      ),
    )
    .orderBy(asc(sessionSets.position));
}
