import { drizzle } from 'drizzle-orm/sql-js';
import initSqlJs from 'sql.js';
import { seedExercises } from '@/db/repositories/exercises';
import {
  addExerciseToSession,
  deleteSet,
  discardSession,
  finishSession,
  getActiveSession,
  getLastPerformance,
  listSessionSets,
  logSet,
  moveSessionExercise,
  removeSessionExercise,
  saveSessionReview,
  startQuickSession,
  swapSessionExercise,
  updateSet,
} from '@/db/repositories/sessions';
import * as schema from '@/db/schema';
import { sessionExercises, sessions } from '@/db/schema';
import type { Db } from '@/db/types';
import type { LoggedSet } from '@/domain/workout';
import { asc, eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '../helpers/testDb';

let mockId = 0;
jest.mock('@/db/ids', () => ({ newId: () => `id-${(mockId += 1)}` }));

const PUSH_UP = 'ex.push-up';
const PLANK = 'ex.plank';
const reps = (count: number, overrides: Partial<LoggedSet> = {}): LoggedSet => ({
  reps: count,
  durationS: null,
  loadKg: null,
  assistLabel: null,
  isWarmup: false,
  ...overrides,
});

async function completedSession(db: Db, startedAt: string, counts: number[]) {
  const id = await startQuickSession(db, new Date(startedAt));
  const entry = await addExerciseToSession(db, id, PUSH_UP);
  for (const count of counts) await logSet(db, entry, reps(count));
  await finishSession(db, id, new Date(startedAt));
  return id;
}

describe('sessions repository', () => {
  let test: TestDb;
  let db: Db;

  beforeEach(async () => {
    test = await createTestDb();
    db = test.db;
    await seedExercises(db);
  });
  afterEach(() => test.close());

  it('fixes the date when the workout starts, even if it ends after midnight', async () => {
    const started = new Date(2026, 2, 10, 23, 50);
    const id = await startQuickSession(db, started);
    await finishSession(db, id, new Date(2026, 2, 11, 0, 30));
    const [row] = await db.select().from(sessions).where(eq(sessions.id, id));
    expect(row.localDate).toBe('2026-03-10');
    expect(row.status).toBe('completed');
  });

  it('returns the open workout instead of starting a second', async () => {
    const first = await startQuickSession(db);
    expect(await startQuickSession(db)).toBe(first);
  });

  it('refuses a second open workout at the database level', async () => {
    await startQuickSession(db);
    await expect(
      db.insert(sessions).values({
        id: 'second',
        title: 'x',
        localDate: '2026-03-10',
        startedAt: '2026-03-10T10:00:00Z',
        status: 'in_progress',
      }),
    ).rejects.toThrow();
  });

  it('allows a new workout after finishing or discarding', async () => {
    const first = await startQuickSession(db);
    await finishSession(db, first);
    const second = await startQuickSession(db);
    expect(second).not.toBe(first);
    await discardSession(db, second);
    expect(await getActiveSession(db)).toBeNull();
    expect(await startQuickSession(db)).not.toBe(second);
  });

  it('does not reopen or re-end a finished workout', async () => {
    const id = await startQuickSession(db, new Date('2026-03-10T10:00:00Z'));
    await finishSession(db, id, new Date('2026-03-10T11:00:00Z'));
    await finishSession(db, id, new Date('2026-03-10T12:00:00Z'));
    await discardSession(db, id);
    const [row] = await db.select().from(sessions).where(eq(sessions.id, id));
    expect(row.status).toBe('completed');
    expect(row.endedAt).toBe('2026-03-10T11:00:00.000Z');
  });

  it('logs sets in order', async () => {
    const id = await startQuickSession(db);
    const entry = await addExerciseToSession(db, id, PUSH_UP);
    await logSet(db, entry, reps(11));
    await logSet(db, entry, reps(10));
    const sets = await listSessionSets(db, id);
    expect(sets.map((s) => [s.position, s.reps])).toEqual([
      [0, 11],
      [1, 10],
    ]);
  });

  it('keeps logged sets when the app is killed mid-workout', async () => {
    const id = await startQuickSession(db);
    const entry = await addExerciseToSession(db, id, PUSH_UP);
    await logSet(db, entry, reps(11));
    await logSet(db, entry, reps(10, { loadKg: 5 }));

    // Only committed data survives in the file, so reopen from the bytes with nothing else kept.
    const SQL = await initSqlJs();
    const reopenedRaw = new SQL.Database(test.raw.export());
    const reopened = drizzle(reopenedRaw, { schema }) as unknown as Db;

    const active = await getActiveSession(reopened);
    expect(active?.id).toBe(id);
    const sets = await listSessionSets(reopened, id);
    expect(sets.map((s) => [s.reps, s.loadKg])).toEqual([
      [11, null],
      [10, 5],
    ]);
    reopenedRaw.close();
  });

  it('edits and deletes a set, and numbers new sets after the highest', async () => {
    const id = await startQuickSession(db);
    const entry = await addExerciseToSession(db, id, PUSH_UP);
    const first = await logSet(db, entry, reps(11));
    const second = await logSet(db, entry, reps(10));
    await updateSet(db, first, reps(12, { assistLabel: 'red band' }));
    await deleteSet(db, second);
    await logSet(db, entry, reps(9));
    const sets = await listSessionSets(db, id);
    expect(sets.map((s) => [s.reps, s.assistLabel])).toEqual([
      [12, 'red band'],
      [9, null],
    ]);
  });

  it('removing an exercise also removes its sets', async () => {
    const id = await startQuickSession(db);
    const entry = await addExerciseToSession(db, id, PUSH_UP);
    await logSet(db, entry, reps(11));
    await removeSessionExercise(db, entry);
    expect(await listSessionSets(db, id)).toEqual([]);
  });

  it('reorders exercises, and ignores moves past either end', async () => {
    const id = await startQuickSession(db);
    const a = await addExerciseToSession(db, id, PUSH_UP);
    const b = await addExerciseToSession(db, id, PLANK);
    const order = async () =>
      (
        await db
          .select()
          .from(sessionExercises)
          .where(eq(sessionExercises.sessionId, id))
          .orderBy(asc(sessionExercises.position))
      ).map((row) => row.id);
    await moveSessionExercise(db, b, 'up');
    expect(await order()).toEqual([b, a]);
    await moveSessionExercise(db, b, 'up');
    await moveSessionExercise(db, a, 'down');
    expect(await order()).toEqual([b, a]);
  });

  it('swaps an exercise only before any sets are logged', async () => {
    const id = await startQuickSession(db);
    const entry = await addExerciseToSession(db, id, PUSH_UP);
    expect(await swapSessionExercise(db, entry, PLANK)).toBe(true);
    await logSet(db, entry, { ...reps(0), reps: null, durationS: 30 });
    expect(await swapSessionExercise(db, entry, PUSH_UP)).toBe(false);
    const [row] = await db.select().from(sessionExercises).where(eq(sessionExercises.id, entry));
    expect(row.exerciseId).toBe(PLANK);
  });

  it('saves effort and notes, treating blank notes as none', async () => {
    const id = await startQuickSession(db);
    await saveSessionReview(db, id, { effort: 8, notes: '  ' });
    const [row] = await db.select().from(sessions).where(eq(sessions.id, id));
    expect(row.effort).toBe(8);
    expect(row.notes).toBeNull();
  });

  describe('getLastPerformance', () => {
    it('is empty with no history', async () => {
      expect(await getLastPerformance(db, PUSH_UP, 'none')).toEqual([]);
    });

    it('returns the most recent completed session', async () => {
      await completedSession(db, '2026-03-01T10:00:00Z', [5, 5]);
      await completedSession(db, '2026-03-03T10:00:00Z', [11, 10, 9]);
      const current = await startQuickSession(db);
      const sets = await getLastPerformance(db, PUSH_UP, current);
      expect(sets.map((s) => s.reps)).toEqual([11, 10, 9]);
    });

    it('ignores the current, discarded, and set-less sessions', async () => {
      await completedSession(db, '2026-03-01T10:00:00Z', [7]);

      const discarded = await startQuickSession(db, new Date('2026-03-02T10:00:00Z'));
      await logSet(db, await addExerciseToSession(db, discarded, PUSH_UP), reps(99));
      await discardSession(db, discarded);

      const empty = await startQuickSession(db, new Date('2026-03-03T10:00:00Z'));
      await addExerciseToSession(db, empty, PUSH_UP);
      await finishSession(db, empty);

      const current = await startQuickSession(db, new Date('2026-03-04T10:00:00Z'));
      await logSet(db, await addExerciseToSession(db, current, PUSH_UP), reps(50));

      const sets = await getLastPerformance(db, PUSH_UP, current);
      expect(sets.map((s) => s.reps)).toEqual([7]);
    });

    it('only returns sets for the requested exercise', async () => {
      const id = await startQuickSession(db, new Date('2026-03-01T10:00:00Z'));
      await logSet(db, await addExerciseToSession(db, id, PUSH_UP), reps(11));
      await logSet(db, await addExerciseToSession(db, id, PLANK), {
        ...reps(0),
        reps: null,
        durationS: 30,
      });
      await finishSession(db, id);
      expect((await getLastPerformance(db, PLANK, 'x')).map((s) => s.durationS)).toEqual([30]);
    });
  });
});
