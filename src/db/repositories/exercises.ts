import { asc, eq, isNull, sql } from 'drizzle-orm';
import {
  EXERCISE_CONTENT_VERSION,
  SEED_EXERCISES,
  type ExercisePattern,
  type TrackingType,
} from '@/content/exercises';
import { newId } from '../ids';
import { exercises } from '../schema';
import type { Db } from '../types';
import { getSetting, setSetting } from './settings';

export type Exercise = typeof exercises.$inferSelect;

const CONTENT_VERSION_KEY = 'exercise_content_version';

/** Adds missing built-in exercises. Never overwrites rows, so updates can't touch user data. */
export async function seedExercises(db: Db): Promise<void> {
  const stored = Number(await getSetting(db, CONTENT_VERSION_KEY)) || 0;
  if (stored >= EXERCISE_CONTENT_VERSION) return;
  await db
    .insert(exercises)
    .values(SEED_EXERCISES.map((exercise) => ({ ...exercise, isCustom: false })))
    .onConflictDoNothing();
  await setSetting(db, CONTENT_VERSION_KEY, String(EXERCISE_CONTENT_VERSION));
}

export async function listExercises(db: Db): Promise<Exercise[]> {
  return db
    .select()
    .from(exercises)
    .where(isNull(exercises.archivedAt))
    .orderBy(asc(exercises.name));
}

export type NewExercise = {
  name: string;
  pattern: ExercisePattern;
  trackingType: TrackingType;
  supportsLoad: boolean;
};

export type CreateExerciseResult = { ok: true; id: string } | { ok: false; message: string };

export async function createExercise(db: Db, input: NewExercise): Promise<CreateExerciseResult> {
  const name = input.name.trim();
  if (!name) return { ok: false, message: 'Enter a name' };
  const duplicates = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(sql`lower(${exercises.name}) = lower(${name}) AND ${exercises.archivedAt} IS NULL`);
  if (duplicates.length > 0)
    return { ok: false, message: 'An exercise with this name already exists' };

  const id = newId();
  await db.insert(exercises).values({ ...input, id, name, isCustom: true });
  return { ok: true, id };
}

/** Archived exercises leave the library but stay available to past workouts. */
export async function archiveExercise(db: Db, id: string, now: Date = new Date()): Promise<void> {
  await db.update(exercises).set({ archivedAt: now.toISOString() }).where(eq(exercises.id, id));
}
