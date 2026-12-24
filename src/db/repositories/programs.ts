import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { toLocalDate, type LocalDate } from '@/domain/dates';
import { resolveTargets, type Targets } from '@/domain/programs';
import { newId } from '../ids';
import {
  enrollments,
  programDayItems,
  programDays,
  programs,
  programWeeks,
  sessionExercises,
  sessions,
} from '../schema';
import type { Db } from '../types';

export type Program = typeof programs.$inferSelect;
export type ProgramWeek = typeof programWeeks.$inferSelect;
export type ProgramDay = typeof programDays.$inferSelect;
export type ProgramDayItem = typeof programDayItems.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;

/** Days that can actually be run, in order. A day with no exercises is skipped. */
function runnableDays(db: Db, programId: string) {
  const days = db
    .select({
      id: programDays.id,
      title: programDays.title,
      position: programDays.position,
      weekNumber: programWeeks.weekNumber,
      isDeload: programWeeks.isDeload,
    })
    .from(programDays)
    .innerJoin(programWeeks, eq(programDays.programWeekId, programWeeks.id))
    .where(eq(programWeeks.programId, programId))
    .orderBy(asc(programWeeks.weekNumber), asc(programDays.position))
    .all();
  if (days.length === 0) return [];
  const withItems = new Set(
    db
      .select({ dayId: programDayItems.programDayId })
      .from(programDayItems)
      .where(
        inArray(
          programDayItems.programDayId,
          days.map((day) => day.id),
        ),
      )
      .all()
      .map((row) => row.dayId),
  );
  return days.filter((day) => withItems.has(day.id));
}

function completeEnrollment(db: Db, enrollmentId: string, today: LocalDate): void {
  db.update(enrollments)
    .set({ status: 'completed', nextProgramDayId: null, endedOn: today })
    .where(eq(enrollments.id, enrollmentId))
    .run();
}

/**
 * Moves on from a day just finished or skipped, ending the program after its last day. Only acts
 * if that day is the next one, so re-finishing or an old workout can't jump the program forward.
 */
export function advanceEnrollment(
  db: Db,
  enrollmentId: string,
  fromDayId: string,
  today: LocalDate,
): void {
  const enrollment = db.select().from(enrollments).where(eq(enrollments.id, enrollmentId)).get();
  if (!enrollment || enrollment.status !== 'active') return;
  if (enrollment.nextProgramDayId !== fromDayId) return;
  const sequence = runnableDays(db, enrollment.programId);
  const next = sequence[sequence.findIndex((day) => day.id === fromDayId) + 1];
  if (next) {
    db.update(enrollments)
      .set({ nextProgramDayId: next.id })
      .where(eq(enrollments.id, enrollmentId))
      .run();
  } else {
    completeEnrollment(db, enrollmentId, today);
  }
}

/**
 * Runs an edit in one transaction, then keeps an active enrollment pointing at a real day: if its
 * next day was removed, it moves to whatever now sits at or after that place in the program.
 */
function editProgram<T>(db: Db, programId: string, edit: (tx: Db) => T, now = new Date()): T {
  return db.transaction((tx) => {
    const enrollment = tx
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.programId, programId), eq(enrollments.status, 'active')))
      .get();
    const place = enrollment
      ? runnableDays(tx, programId).find((day) => day.id === enrollment.nextProgramDayId)
      : undefined;

    const result = edit(tx);

    if (enrollment && place) {
      const sequence = runnableDays(tx, programId);
      if (!sequence.some((day) => day.id === enrollment.nextProgramDayId)) {
        const next = sequence.find(
          (day) =>
            day.weekNumber > place.weekNumber ||
            (day.weekNumber === place.weekNumber && day.position >= place.position),
        );
        if (next) {
          tx.update(enrollments)
            .set({ nextProgramDayId: next.id })
            .where(eq(enrollments.id, enrollment.id))
            .run();
        } else {
          completeEnrollment(tx, enrollment.id, toLocalDate(now));
        }
      }
    }
    return result;
  });
}

function programIdOfWeek(db: Db, weekId: string): string {
  const week = db.select().from(programWeeks).where(eq(programWeeks.id, weekId)).get();
  if (!week) throw new Error(`Unknown program week ${weekId}`);
  return week.programId;
}

function dayContext(db: Db, dayId: string): { programId: string; weekId: string } {
  const day = db.select().from(programDays).where(eq(programDays.id, dayId)).get();
  if (!day) throw new Error(`Unknown program day ${dayId}`);
  return { programId: programIdOfWeek(db, day.programWeekId), weekId: day.programWeekId };
}

function itemContext(db: Db, itemId: string): { programId: string; dayId: string } {
  const item = db.select().from(programDayItems).where(eq(programDayItems.id, itemId)).get();
  if (!item) throw new Error(`Unknown program item ${itemId}`);
  return { programId: dayContext(db, item.programDayId).programId, dayId: item.programDayId };
}

export type CreateProgramResult = { ok: true; id: string } | { ok: false; message: string };

export async function createProgram(
  db: Db,
  input: { name: string; weeks: number; description?: string | null },
  now: Date = new Date(),
): Promise<CreateProgramResult> {
  const name = input.name.trim();
  if (!name) return { ok: false, message: 'Enter a name' };
  if (!Number.isInteger(input.weeks) || input.weeks < 1 || input.weeks > 52) {
    return { ok: false, message: 'Enter 1 to 52 weeks' };
  }
  const id = newId();
  db.transaction((tx) => {
    tx.insert(programs)
      .values({
        id,
        name,
        description: input.description?.trim() || null,
        source: 'custom',
        createdAt: now.toISOString(),
      })
      .run();
    for (let weekNumber = 1; weekNumber <= input.weeks; weekNumber += 1) {
      tx.insert(programWeeks)
        .values({ id: newId(), programId: id, weekNumber, isDeload: false })
        .run();
    }
  });
  return { ok: true, id };
}

export async function renameProgram(db: Db, programId: string, name: string): Promise<boolean> {
  const trimmed = name.trim();
  if (!trimmed) return false;
  db.update(programs).set({ name: trimmed }).where(eq(programs.id, programId)).run();
  return true;
}

export async function addWeek(db: Db, programId: string): Promise<string> {
  const last = db
    .select()
    .from(programWeeks)
    .where(eq(programWeeks.programId, programId))
    .orderBy(desc(programWeeks.weekNumber))
    .limit(1)
    .get();
  const id = newId();
  db.insert(programWeeks)
    .values({ id, programId, weekNumber: (last?.weekNumber ?? 0) + 1, isDeload: false })
    .run();
  return id;
}

/** Removes a week and renumbers later ones. A program always keeps at least one week. */
export async function removeWeek(db: Db, weekId: string): Promise<boolean> {
  const programId = programIdOfWeek(db, weekId);
  return editProgram(db, programId, (tx) => {
    const weeks = tx
      .select()
      .from(programWeeks)
      .where(eq(programWeeks.programId, programId))
      .orderBy(asc(programWeeks.weekNumber))
      .all();
    if (weeks.length <= 1) return false;
    tx.delete(programWeeks).where(eq(programWeeks.id, weekId)).run();
    weeks
      .filter((week) => week.id !== weekId)
      .forEach((week, index) => {
        tx.update(programWeeks)
          .set({ weekNumber: index + 1 })
          .where(eq(programWeeks.id, week.id))
          .run();
      });
    return true;
  });
}

export async function setWeekDeload(db: Db, weekId: string, isDeload: boolean): Promise<void> {
  db.update(programWeeks).set({ isDeload }).where(eq(programWeeks.id, weekId)).run();
}

export async function addDay(db: Db, weekId: string, title: string): Promise<string> {
  const last = db
    .select()
    .from(programDays)
    .where(eq(programDays.programWeekId, weekId))
    .orderBy(desc(programDays.position))
    .limit(1)
    .get();
  const id = newId();
  db.insert(programDays)
    .values({
      id,
      programWeekId: weekId,
      position: (last?.position ?? -1) + 1,
      title: title.trim() || 'Workout',
    })
    .run();
  return id;
}

export async function renameDay(db: Db, dayId: string, title: string): Promise<void> {
  const trimmed = title.trim();
  if (trimmed)
    db.update(programDays).set({ title: trimmed }).where(eq(programDays.id, dayId)).run();
}

export async function removeDay(db: Db, dayId: string): Promise<void> {
  editProgram(db, dayContext(db, dayId).programId, (tx) => {
    tx.delete(programDays).where(eq(programDays.id, dayId)).run();
  });
}

export async function moveDay(db: Db, dayId: string, direction: 'up' | 'down'): Promise<void> {
  const { weekId } = dayContext(db, dayId);
  const days = db
    .select()
    .from(programDays)
    .where(eq(programDays.programWeekId, weekId))
    .orderBy(asc(programDays.position))
    .all();
  const index = days.findIndex((day) => day.id === dayId);
  const neighbour = days[index + (direction === 'up' ? -1 : 1)];
  if (!neighbour) return;
  db.transaction((tx) => {
    tx.update(programDays)
      .set({ position: neighbour.position })
      .where(eq(programDays.id, dayId))
      .run();
    tx.update(programDays)
      .set({ position: days[index].position })
      .where(eq(programDays.id, neighbour.id))
      .run();
  });
}

export async function addItem(
  db: Db,
  dayId: string,
  exerciseId: string,
  targets: Targets & { notes?: string | null },
): Promise<string> {
  const last = db
    .select()
    .from(programDayItems)
    .where(eq(programDayItems.programDayId, dayId))
    .orderBy(desc(programDayItems.position))
    .limit(1)
    .get();
  const id = newId();
  db.insert(programDayItems)
    .values({
      ...targets,
      id,
      programDayId: dayId,
      position: (last?.position ?? -1) + 1,
      slotKey: newId(),
      exerciseId,
    })
    .run();
  return id;
}

export async function updateItem(
  db: Db,
  itemId: string,
  targets: Targets & { notes?: string | null },
): Promise<void> {
  db.update(programDayItems).set(targets).where(eq(programDayItems.id, itemId)).run();
}

export async function swapItemExercise(db: Db, itemId: string, exerciseId: string): Promise<void> {
  db.update(programDayItems).set({ exerciseId }).where(eq(programDayItems.id, itemId)).run();
}

export async function removeItem(db: Db, itemId: string): Promise<void> {
  editProgram(db, itemContext(db, itemId).programId, (tx) => {
    tx.delete(programDayItems).where(eq(programDayItems.id, itemId)).run();
  });
}

export async function moveItem(db: Db, itemId: string, direction: 'up' | 'down'): Promise<void> {
  const { dayId } = itemContext(db, itemId);
  const items = db
    .select()
    .from(programDayItems)
    .where(eq(programDayItems.programDayId, dayId))
    .orderBy(asc(programDayItems.position))
    .all();
  const index = items.findIndex((item) => item.id === itemId);
  const neighbour = items[index + (direction === 'up' ? -1 : 1)];
  if (!neighbour) return;
  db.transaction((tx) => {
    tx.update(programDayItems)
      .set({ position: neighbour.position })
      .where(eq(programDayItems.id, itemId))
      .run();
    tx.update(programDayItems)
      .set({ position: items[index].position })
      .where(eq(programDayItems.id, neighbour.id))
      .run();
  });
}

function copyDaysInto(tx: Db, sourceWeekId: string, targetWeekId: string): void {
  const days = tx
    .select()
    .from(programDays)
    .where(eq(programDays.programWeekId, sourceWeekId))
    .orderBy(asc(programDays.position))
    .all();
  for (const day of days) {
    const newDayId = newId();
    tx.insert(programDays)
      .values({ ...day, id: newDayId, programWeekId: targetWeekId })
      .run();
    const items = tx
      .select()
      .from(programDayItems)
      .where(eq(programDayItems.programDayId, day.id))
      .all();
    for (const item of items) {
      tx.insert(programDayItems)
        .values({ ...item, id: newId(), programDayId: newDayId })
        .run();
    }
  }
}

/** Replaces each target week's days with a copy of the source week, keeping slot keys. */
export async function copyWeek(
  db: Db,
  sourceWeekId: string,
  targetWeekIds: readonly string[],
): Promise<void> {
  const programId = programIdOfWeek(db, sourceWeekId);
  editProgram(db, programId, (tx) => {
    for (const targetWeekId of targetWeekIds) {
      if (targetWeekId === sourceWeekId) continue;
      tx.delete(programDays).where(eq(programDays.programWeekId, targetWeekId)).run();
      copyDaysInto(tx, sourceWeekId, targetWeekId);
    }
  });
}

/** Makes an independent editable copy. Slot keys are new, since it's a different program. */
export async function duplicateProgram(
  db: Db,
  programId: string,
  now: Date = new Date(),
): Promise<string> {
  const id = newId();
  db.transaction((tx) => {
    const program = tx.select().from(programs).where(eq(programs.id, programId)).get();
    if (!program) throw new Error(`Unknown program ${programId}`);
    tx.insert(programs)
      .values({
        ...program,
        id,
        name: `${program.name} (copy)`,
        source: 'custom',
        createdAt: now.toISOString(),
        archivedAt: null,
      })
      .run();
    const weeks = tx.select().from(programWeeks).where(eq(programWeeks.programId, programId)).all();
    const slotKeys = new Map<string, string>();
    for (const week of weeks) {
      const newWeekId = newId();
      tx.insert(programWeeks)
        .values({ ...week, id: newWeekId, programId: id })
        .run();
      copyDaysInto(tx, week.id, newWeekId);
      const days = tx
        .select()
        .from(programDays)
        .where(eq(programDays.programWeekId, newWeekId))
        .all();
      for (const day of days) {
        const items = tx
          .select()
          .from(programDayItems)
          .where(eq(programDayItems.programDayId, day.id))
          .all();
        for (const item of items) {
          if (!slotKeys.has(item.slotKey)) slotKeys.set(item.slotKey, newId());
          tx.update(programDayItems)
            .set({ slotKey: slotKeys.get(item.slotKey)! })
            .where(eq(programDayItems.id, item.id))
            .run();
        }
      }
    }
  });
  return id;
}

/**
 * Past workouts keep their own copy of targets, but still link back to their program. So a program
 * that has been run is archived, and one that never ran is really deleted.
 */
export async function removeProgram(
  db: Db,
  programId: string,
  now: Date = new Date(),
): Promise<'active' | 'archived' | 'deleted'> {
  return db.transaction((tx) => {
    const used = tx.select().from(enrollments).where(eq(enrollments.programId, programId)).all();
    if (used.some((enrollment) => enrollment.status === 'active')) return 'active';
    if (used.length > 0) {
      tx.update(programs)
        .set({ archivedAt: now.toISOString() })
        .where(eq(programs.id, programId))
        .run();
      return 'archived';
    }
    tx.delete(programs).where(eq(programs.id, programId)).run();
    return 'deleted';
  });
}

export function getActiveEnrollment(db: Db): Enrollment | null {
  return db.select().from(enrollments).where(eq(enrollments.status, 'active')).get() ?? null;
}

export type EnrollResult =
  | { ok: true; id: string }
  | { ok: false; reason: 'no-workouts' | 'already-active' | 'no-weekdays' };

export async function enroll(
  db: Db,
  input: { programId: string; startedOn: LocalDate; weekdays: readonly number[] },
): Promise<EnrollResult> {
  if (input.weekdays.length === 0) return { ok: false, reason: 'no-weekdays' };
  return db.transaction((tx): EnrollResult => {
    if (getActiveEnrollment(tx)) return { ok: false, reason: 'already-active' };
    const first = runnableDays(tx, input.programId)[0];
    if (!first) return { ok: false, reason: 'no-workouts' };
    const id = newId();
    tx.insert(enrollments)
      .values({
        id,
        programId: input.programId,
        startedOn: input.startedOn,
        trainingWeekdays: JSON.stringify([...input.weekdays].sort()),
        nextProgramDayId: first.id,
        status: 'active',
      })
      .run();
    return { ok: true, id };
  });
}

export async function endEnrollment(
  db: Db,
  enrollmentId: string,
  now: Date = new Date(),
): Promise<void> {
  db.update(enrollments)
    .set({ status: 'abandoned', nextProgramDayId: null, endedOn: toLocalDate(now) })
    .where(and(eq(enrollments.id, enrollmentId), eq(enrollments.status, 'active')))
    .run();
}

export async function skipNextDay(
  db: Db,
  enrollmentId: string,
  now: Date = new Date(),
): Promise<void> {
  db.transaction((tx) => {
    const enrollment = tx.select().from(enrollments).where(eq(enrollments.id, enrollmentId)).get();
    if (enrollment?.nextProgramDayId) {
      advanceEnrollment(tx, enrollmentId, enrollment.nextProgramDayId, toLocalDate(now));
    }
  });
}

/**
 * Starts the program's next workout, copying in its targets. If a workout is already open, returns
 * that instead, so a double tap or a quick workout in progress can't create a second.
 */
export async function startNextSession(
  db: Db,
  enrollmentId: string,
  now: Date = new Date(),
): Promise<string | null> {
  return db.transaction((tx) => {
    const open = tx.select().from(sessions).where(eq(sessions.status, 'in_progress')).get();
    if (open) return open.id;
    const enrollment = tx.select().from(enrollments).where(eq(enrollments.id, enrollmentId)).get();
    if (!enrollment || enrollment.status !== 'active' || !enrollment.nextProgramDayId) return null;
    const day = runnableDays(tx, enrollment.programId).find(
      (candidate) => candidate.id === enrollment.nextProgramDayId,
    );
    if (!day) return null;

    const id = newId();
    tx.insert(sessions)
      .values({
        id,
        title: `${day.title} · Week ${day.weekNumber}${day.isDeload ? ' (deload)' : ''}`,
        localDate: toLocalDate(now),
        startedAt: now.toISOString(),
        status: 'in_progress',
        enrollmentId,
        programDayId: day.id,
      })
      .run();
    const items = tx
      .select()
      .from(programDayItems)
      .where(eq(programDayItems.programDayId, day.id))
      .orderBy(asc(programDayItems.position))
      .all();
    items.forEach((item, position) => {
      const targets = resolveTargets(item, day.isDeload);
      tx.insert(sessionExercises)
        .values({
          id: newId(),
          sessionId: id,
          exerciseId: item.exerciseId,
          position,
          notes: item.notes,
          slotKey: item.slotKey,
          targetSets: targets.targetSets,
          targetMin: targets.targetMin,
          targetMax: targets.targetMax,
          targetLoadKg: targets.targetLoadKg,
          restSeconds: targets.restSeconds,
        })
        .run();
    });
    return id;
  });
}
