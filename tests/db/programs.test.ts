import { asc, eq } from 'drizzle-orm';
import { DEFAULT_TARGETS } from '@/domain/programs';
import { seedExercises } from '@/db/repositories/exercises';
import {
  addDay,
  addItem,
  addWeek,
  copyWeek,
  createProgram,
  duplicateProgram,
  endEnrollment,
  enroll,
  getActiveEnrollment,
  moveDay,
  moveItem,
  removeDay,
  removeItem,
  removeProgram,
  removeWeek,
  setWeekDeload,
  skipNextDay,
  startNextSession,
  updateItem,
} from '@/db/repositories/programs';
import {
  addExerciseToSession,
  discardSession,
  finishSession,
  getActiveSession,
  listSessionSets,
  logSet,
  startQuickSession,
} from '@/db/repositories/sessions';
import {
  enrollments,
  programDayItems,
  programDays,
  programs,
  programWeeks,
  sessionExercises,
  sessions,
} from '@/db/schema';
import type { Db } from '@/db/types';
import { createTestDb, type TestDb } from '../helpers/testDb';

let mockId = 0;
jest.mock('@/db/ids', () => ({ newId: () => `id-${(mockId += 1)}` }));

const PUSH_UP = 'ex.push-up';
const PULL_UP = 'ex.pull-up';
const PLANK = 'ex.plank';
const TODAY = '2026-12-24';
const reps = (count: number) => ({
  reps: count,
  durationS: null,
  loadKg: null,
  assistLabel: null,
  isWarmup: false,
});

describe('programs', () => {
  let test: TestDb;
  let db: Db;

  beforeEach(async () => {
    test = await createTestDb();
    db = test.db;
    await seedExercises(db);
  });
  afterEach(() => test.close());

  async function newProgram(weeks: number) {
    const result = await createProgram(db, { name: 'Plan', weeks });
    if (!result.ok) throw new Error(result.message);
    const rows = db
      .select()
      .from(programWeeks)
      .where(eq(programWeeks.programId, result.id))
      .orderBy(asc(programWeeks.weekNumber))
      .all();
    return { id: result.id, weeks: rows.map((week) => week.id) };
  }

  async function dayWith(weekId: string, title: string, exerciseId = PUSH_UP) {
    const dayId = await addDay(db, weekId, title);
    await addItem(db, dayId, exerciseId, DEFAULT_TARGETS.reps);
    return dayId;
  }

  async function enrolled(programId: string) {
    const result = await enroll(db, { programId, startedOn: TODAY, weekdays: [1, 3, 5] });
    if (!result.ok) throw new Error(result.reason);
    return result.id;
  }

  const enrollment = (id: string) =>
    db.select().from(enrollments).where(eq(enrollments.id, id)).get()!;

  describe('creating', () => {
    it('creates numbered weeks', async () => {
      const program = await newProgram(3);
      const weeks = db.select().from(programWeeks).orderBy(asc(programWeeks.weekNumber)).all();
      expect(weeks.map((w) => w.weekNumber)).toEqual([1, 2, 3]);
      expect(program.weeks).toHaveLength(3);
    });

    it('rejects a blank name and bad week counts', async () => {
      expect((await createProgram(db, { name: ' ', weeks: 1 })).ok).toBe(false);
      expect((await createProgram(db, { name: 'x', weeks: 0 })).ok).toBe(false);
      expect((await createProgram(db, { name: 'x', weeks: 53 })).ok).toBe(false);
    });

    it('adds and removes weeks, renumbering and keeping at least one', async () => {
      const program = await newProgram(3);
      await removeWeek(db, program.weeks[0]);
      const numbers = () =>
        db
          .select()
          .from(programWeeks)
          .orderBy(asc(programWeeks.weekNumber))
          .all()
          .map((w) => [w.id, w.weekNumber]);
      expect(numbers()).toEqual([
        [program.weeks[1], 1],
        [program.weeks[2], 2],
      ]);
      await addWeek(db, program.id);
      expect(numbers()[2][1]).toBe(3);
      const single = await newProgram(1);
      expect(await removeWeek(db, single.weeks[0])).toBe(false);
    });

    it('orders days and items, and moves them', async () => {
      const { weeks } = await newProgram(1);
      const a = await addDay(db, weeks[0], 'A');
      const b = await addDay(db, weeks[0], '  ');
      await moveDay(db, b, 'up');
      const days = db.select().from(programDays).orderBy(asc(programDays.position)).all();
      expect(days.map((d) => d.id)).toEqual([b, a]);
      expect(days[0].title).toBe('Workout');

      const first = await addItem(db, a, PUSH_UP, DEFAULT_TARGETS.reps);
      const second = await addItem(db, a, PULL_UP, DEFAULT_TARGETS.reps);
      await moveItem(db, first, 'up'); // already first
      await moveItem(db, second, 'up');
      const items = db.select().from(programDayItems).orderBy(asc(programDayItems.position)).all();
      expect(items.map((i) => i.id)).toEqual([second, first]);
    });
  });

  describe('copyWeek', () => {
    it('copies days and targets, keeping slot keys, and replaces what was there', async () => {
      const { weeks } = await newProgram(3);
      const day = await dayWith(weeks[0], 'Push');
      await dayWith(weeks[1], 'Old day', PLANK);
      await copyWeek(db, weeks[0], [weeks[1], weeks[2]]);

      const dayRows = db.select().from(programDays).all();
      expect(dayRows.map((d) => d.title)).toEqual(['Push', 'Push', 'Push']);
      const items = db.select().from(programDayItems).all();
      expect(items).toHaveLength(3);
      expect(new Set(items.map((i) => i.slotKey)).size).toBe(1);
      expect(new Set(items.map((i) => i.id)).size).toBe(3);
      expect(items.every((i) => i.exerciseId === PUSH_UP)).toBe(true);
      expect(dayRows.find((d) => d.programWeekId === weeks[0])?.id).toBe(day);
    });

    it('ignores the source week as a target', async () => {
      const { weeks } = await newProgram(1);
      await dayWith(weeks[0], 'Push');
      await copyWeek(db, weeks[0], [weeks[0]]);
      expect(db.select().from(programDays).all()).toHaveLength(1);
    });

    it('makes later edits to a copy independent', async () => {
      const { weeks } = await newProgram(2);
      const day = await dayWith(weeks[0], 'Push');
      await copyWeek(db, weeks[0], [weeks[1]]);
      const original = db
        .select()
        .from(programDayItems)
        .where(eq(programDayItems.programDayId, day))
        .get()!;
      await updateItem(db, original.id, { ...DEFAULT_TARGETS.reps, targetSets: 9 });
      const sets = db
        .select()
        .from(programDayItems)
        .all()
        .map((i) => i.targetSets)
        .sort();
      expect(sets).toEqual([3, 9]);
    });
  });

  describe('enrolling', () => {
    it('points at the first day, skipping days with no exercises', async () => {
      const { id, weeks } = await newProgram(1);
      await addDay(db, weeks[0], 'Empty');
      const real = await dayWith(weeks[0], 'Push');
      const enrollmentId = await enrolled(id);
      expect(enrollment(enrollmentId).nextProgramDayId).toBe(real);
      expect(enrollment(enrollmentId).trainingWeekdays).toBe('[1,3,5]');
    });

    it('refuses a program with no workouts, or no weekdays', async () => {
      const { id, weeks } = await newProgram(1);
      await addDay(db, weeks[0], 'Empty');
      const input = { programId: id, startedOn: TODAY };
      expect(await enroll(db, { ...input, weekdays: [1] })).toEqual({
        ok: false,
        reason: 'no-workouts',
      });
      await dayWith(weeks[0], 'Push');
      expect(await enroll(db, { ...input, weekdays: [] })).toEqual({
        ok: false,
        reason: 'no-weekdays',
      });
    });

    it('allows only one active program', async () => {
      const a = await newProgram(1);
      await dayWith(a.weeks[0], 'A');
      const b = await newProgram(1);
      await dayWith(b.weeks[0], 'B');
      const first = await enrolled(a.id);
      expect(await enroll(db, { programId: b.id, startedOn: TODAY, weekdays: [1] })).toEqual({
        ok: false,
        reason: 'already-active',
      });
      await endEnrollment(db, first);
      expect(enrollment(first).status).toBe('abandoned');
      expect(enrollment(first).endedOn).not.toBeNull();
      expect((await enroll(db, { programId: b.id, startedOn: TODAY, weekdays: [1] })).ok).toBe(
        true,
      );
    });

    it('refuses a second active program at the database level', async () => {
      const { id, weeks } = await newProgram(1);
      await dayWith(weeks[0], 'A');
      await enrolled(id);
      expect(() =>
        db
          .insert(enrollments)
          .values({
            id: 'x',
            programId: id,
            startedOn: TODAY,
            trainingWeekdays: '[]',
            status: 'active',
          })
          .run(),
      ).toThrow();
    });
  });

  describe('running a program', () => {
    it('runs a multi-week program from first day to last', async () => {
      const { id, weeks } = await newProgram(3);
      await dayWith(weeks[0], 'Push');
      await dayWith(weeks[0], 'Pull', PULL_UP);
      await copyWeek(db, weeks[0], [weeks[1], weeks[2]]);
      await setWeekDeload(db, weeks[2], true);
      const enrollmentId = await enrolled(id);

      const titles: string[] = [];
      for (let i = 0; i < 6; i += 1) {
        expect(enrollment(enrollmentId).status).toBe('active');
        const sessionId = (await startNextSession(db, enrollmentId))!;
        const session = db.select().from(sessions).where(eq(sessions.id, sessionId)).get()!;
        titles.push(session.title);
        const [entry] = db
          .select()
          .from(sessionExercises)
          .where(eq(sessionExercises.sessionId, sessionId))
          .all();
        await logSet(db, entry.id, reps(10));
        await finishSession(db, sessionId);
      }

      expect(titles).toEqual([
        'Push · Week 1',
        'Pull · Week 1',
        'Push · Week 2',
        'Pull · Week 2',
        'Push · Week 3 (deload)',
        'Pull · Week 3 (deload)',
      ]);
      const done = enrollment(enrollmentId);
      expect(done.status).toBe('completed');
      expect(done.nextProgramDayId).toBeNull();
      expect(done.endedOn).not.toBeNull();
      expect(getActiveEnrollment(db)).toBeNull();
      expect(await startNextSession(db, enrollmentId)).toBeNull();
    });

    it('copies targets into the session, halving sets in a deload', async () => {
      const { id, weeks } = await newProgram(1);
      const day = await addDay(db, weeks[0], 'Push');
      await addItem(db, day, PUSH_UP, {
        targetSets: 5,
        targetMin: 6,
        targetMax: 10,
        targetLoadKg: 5,
        restSeconds: 60,
        notes: 'slow',
      });
      await setWeekDeload(db, weeks[0], true);
      const sessionId = (await startNextSession(db, await enrolled(id)))!;
      const [entry] = db
        .select()
        .from(sessionExercises)
        .where(eq(sessionExercises.sessionId, sessionId))
        .all();
      expect(entry).toMatchObject({
        exerciseId: PUSH_UP,
        targetSets: 3,
        targetMin: 6,
        targetMax: 10,
        targetLoadKg: 5,
        restSeconds: 60,
        notes: 'slow',
      });
      const slot = db.select().from(programDayItems).get()!.slotKey;
      expect(entry.slotKey).toBe(slot);
    });

    it('editing a program later leaves past workouts unchanged', async () => {
      const { id, weeks } = await newProgram(2);
      const day = await dayWith(weeks[0], 'Push');
      await copyWeek(db, weeks[0], [weeks[1]]);
      const enrollmentId = await enrolled(id);
      const sessionId = (await startNextSession(db, enrollmentId))!;
      const [entry] = db
        .select()
        .from(sessionExercises)
        .where(eq(sessionExercises.sessionId, sessionId))
        .all();
      await logSet(db, entry.id, reps(10));
      await finishSession(db, sessionId);

      const snapshot = () => ({
        session: db.select().from(sessions).where(eq(sessions.id, sessionId)).get(),
        entries: db
          .select()
          .from(sessionExercises)
          .where(eq(sessionExercises.sessionId, sessionId))
          .all(),
      });
      const before = snapshot();
      const sets = await listSessionSets(db, sessionId);

      const item = db
        .select()
        .from(programDayItems)
        .where(eq(programDayItems.programDayId, day))
        .get()!;
      await updateItem(db, item.id, { ...DEFAULT_TARGETS.reps, targetSets: 9, targetMin: 1 });
      await removeItem(db, item.id);
      await removeDay(db, day);

      const after = snapshot();
      expect(after.entries).toEqual(before.entries);
      expect(after.session).toEqual({ ...before.session, programDayId: null });
      expect(await listSessionSets(db, sessionId)).toEqual(sets);
    });

    it('only moves on when finishing, not on starting or discarding', async () => {
      const { id, weeks } = await newProgram(1);
      const first = await dayWith(weeks[0], 'A');
      await dayWith(weeks[0], 'B');
      const enrollmentId = await enrolled(id);
      const sessionId = (await startNextSession(db, enrollmentId))!;
      expect(enrollment(enrollmentId).nextProgramDayId).toBe(first);
      await discardSession(db, sessionId);
      expect(enrollment(enrollmentId).nextProgramDayId).toBe(first);
    });

    it('finishing twice only moves on once', async () => {
      const { id, weeks } = await newProgram(1);
      await dayWith(weeks[0], 'A');
      const second = await dayWith(weeks[0], 'B');
      await dayWith(weeks[0], 'C');
      const enrollmentId = await enrolled(id);
      const sessionId = (await startNextSession(db, enrollmentId))!;
      await finishSession(db, sessionId);
      await finishSession(db, sessionId);
      expect(enrollment(enrollmentId).nextProgramDayId).toBe(second);
    });

    it('a workout started before a skip does not move the program again', async () => {
      const { id, weeks } = await newProgram(1);
      await dayWith(weeks[0], 'A');
      const second = await dayWith(weeks[0], 'B');
      await dayWith(weeks[0], 'C');
      const enrollmentId = await enrolled(id);
      const sessionId = (await startNextSession(db, enrollmentId))!;
      await skipNextDay(db, enrollmentId);
      await finishSession(db, sessionId);
      expect(enrollment(enrollmentId).nextProgramDayId).toBe(second);
    });

    it('skip moves on, and ends the program after the last day', async () => {
      const { id, weeks } = await newProgram(1);
      await dayWith(weeks[0], 'A');
      const second = await dayWith(weeks[0], 'B');
      const enrollmentId = await enrolled(id);
      await skipNextDay(db, enrollmentId);
      expect(enrollment(enrollmentId).nextProgramDayId).toBe(second);
      await skipNextDay(db, enrollmentId);
      expect(enrollment(enrollmentId).status).toBe('completed');
    });

    it('returns the open workout rather than starting a second', async () => {
      const { id, weeks } = await newProgram(1);
      await dayWith(weeks[0], 'A');
      const enrollmentId = await enrolled(id);
      const quick = await startQuickSession(db);
      expect(await startNextSession(db, enrollmentId)).toBe(quick);
    });

    it('a quick workout does not move the program', async () => {
      const { id, weeks } = await newProgram(1);
      const first = await dayWith(weeks[0], 'A');
      await dayWith(weeks[0], 'B');
      const enrollmentId = await enrolled(id);
      const quick = await startQuickSession(db);
      await logSet(db, await addExerciseToSession(db, quick, PLANK), {
        ...reps(0),
        reps: null,
        durationS: 30,
      });
      await finishSession(db, quick);
      expect(enrollment(enrollmentId).nextProgramDayId).toBe(first);
    });

    it('keeps a session resumable and linked after being reopened', async () => {
      const { id, weeks } = await newProgram(1);
      await dayWith(weeks[0], 'A');
      const sessionId = (await startNextSession(db, await enrolled(id)))!;
      expect((await getActiveSession(db))?.id).toBe(sessionId);
    });
  });

  describe('editing a program in use', () => {
    async function running() {
      const { id, weeks } = await newProgram(2);
      const a = await dayWith(weeks[0], 'A');
      const b = await dayWith(weeks[0], 'B');
      const c = await dayWith(weeks[1], 'C');
      const enrollmentId = await enrolled(id);
      return { id, weeks, a, b, c, enrollmentId };
    }

    it('moves to the following day when the next day is removed', async () => {
      const { a, b, enrollmentId } = await running();
      await removeDay(db, a);
      expect(enrollment(enrollmentId).nextProgramDayId).toBe(b);
    });

    it('moves on when the next day loses its last exercise', async () => {
      const { a, b, enrollmentId } = await running();
      const item = db
        .select()
        .from(programDayItems)
        .where(eq(programDayItems.programDayId, a))
        .get()!;
      await removeItem(db, item.id);
      expect(enrollment(enrollmentId).nextProgramDayId).toBe(b);
    });

    it('moves to the next week when a whole week is removed', async () => {
      const { weeks, c, enrollmentId } = await running();
      await removeWeek(db, weeks[0]);
      expect(enrollment(enrollmentId).nextProgramDayId).toBe(c);
    });

    it('lands on the copy when the next day is replaced by copying a week', async () => {
      const { weeks, enrollmentId } = await running();
      await copyWeek(db, weeks[1], [weeks[0]]);
      const next = enrollment(enrollmentId).nextProgramDayId!;
      const day = db.select().from(programDays).where(eq(programDays.id, next)).get()!;
      expect(day.title).toBe('C');
      expect(day.programWeekId).toBe(weeks[0]);
    });

    it('completes the program when nothing is left to run', async () => {
      const { id, weeks } = await newProgram(1);
      const only = await dayWith(weeks[0], 'A');
      const enrollmentId = await enrolled(id);
      await removeDay(db, only);
      expect(enrollment(enrollmentId).status).toBe('completed');
    });

    it('leaves the pointer alone when editing elsewhere', async () => {
      const { a, c, enrollmentId } = await running();
      await removeDay(db, c);
      expect(enrollment(enrollmentId).nextProgramDayId).toBe(a);
    });
  });

  describe('duplicate and remove', () => {
    it('duplicates everything with new IDs and slot keys, as a custom program', async () => {
      const { id, weeks } = await newProgram(2);
      await dayWith(weeks[0], 'A');
      await copyWeek(db, weeks[0], [weeks[1]]);
      await setWeekDeload(db, weeks[1], true);
      db.update(programs).set({ source: 'starter' }).where(eq(programs.id, id)).run();

      const copyId = await duplicateProgram(db, id);
      const copy = db.select().from(programs).where(eq(programs.id, copyId)).get()!;
      expect(copy).toMatchObject({ name: 'Plan (copy)', source: 'custom' });

      const items = db.select().from(programDayItems).all();
      expect(items).toHaveLength(4);
      const keys = new Set(items.map((i) => i.slotKey));
      expect(keys.size).toBe(2); // one for the original's slot, one for the copy's, each shared
      const copyWeeks = db
        .select()
        .from(programWeeks)
        .where(eq(programWeeks.programId, copyId))
        .orderBy(asc(programWeeks.weekNumber))
        .all();
      expect(copyWeeks.map((w) => w.isDeload)).toEqual([false, true]);
    });

    it('really deletes a program that never ran', async () => {
      const { id, weeks } = await newProgram(1);
      await dayWith(weeks[0], 'A');
      expect(await removeProgram(db, id)).toBe('deleted');
      expect(db.select().from(programs).all()).toEqual([]);
      expect(db.select().from(programDayItems).all()).toEqual([]);
    });

    it('archives a program with history, keeping its workouts', async () => {
      const { id, weeks } = await newProgram(1);
      await dayWith(weeks[0], 'A');
      const enrollmentId = await enrolled(id);
      const sessionId = (await startNextSession(db, enrollmentId))!;
      await finishSession(db, sessionId);
      expect(await removeProgram(db, id)).toBe('archived');
      const row = db.select().from(programs).where(eq(programs.id, id)).get()!;
      expect(row.archivedAt).not.toBeNull();
      expect(db.select().from(sessions).all()).toHaveLength(1);
    });

    it('refuses to remove the active program', async () => {
      const { id, weeks } = await newProgram(1);
      await dayWith(weeks[0], 'A');
      await enrolled(id);
      expect(await removeProgram(db, id)).toBe('active');
      expect(db.select().from(programs).all()).toHaveLength(1);
    });
  });
});
