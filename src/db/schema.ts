import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

/** Weight is always stored in kg at full precision. The unit setting only affects display. */
export const weightEntries = sqliteTable('weight_entries', {
  id: text('id').primaryKey(),
  localDate: text('local_date').notNull().unique(),
  weightKg: real('weight_kg').notNull(),
  note: text('note'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const exercises = sqliteTable('exercises', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  pattern: text('pattern', {
    enum: ['push', 'pull', 'legs', 'core', 'skill', 'mobility'],
  }).notNull(),
  trackingType: text('tracking_type', { enum: ['reps', 'hold'] }).notNull(),
  supportsLoad: integer('supports_load', { mode: 'boolean' }).notNull(),
  instructions: text('instructions'),
  isCustom: integer('is_custom', { mode: 'boolean' }).notNull(),
  archivedAt: text('archived_at'),
});

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    /** The calendar date the session started. A workout past midnight stays on this date. */
    localDate: text('local_date').notNull(),
    startedAt: text('started_at').notNull(),
    endedAt: text('ended_at'),
    status: text('status', { enum: ['in_progress', 'completed', 'discarded'] }).notNull(),
    effort: integer('effort'),
    notes: text('notes'),
  },
  (table) => [
    index('sessions_local_date_status').on(table.localDate, table.status),
    // The database itself guarantees only one workout can be in progress.
    uniqueIndex('sessions_one_in_progress')
      .on(table.status)
      .where(sql`${table.status} = 'in_progress'`),
  ],
);

export const sessionExercises = sqliteTable(
  'session_exercises',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    position: integer('position').notNull(),
    notes: text('notes'),
  },
  (table) => [
    index('session_exercises_exercise').on(table.exerciseId),
    index('session_exercises_session').on(table.sessionId),
  ],
);

export const sessionSets = sqliteTable(
  'session_sets',
  {
    id: text('id').primaryKey(),
    sessionExerciseId: text('session_exercise_id')
      .notNull()
      .references(() => sessionExercises.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    reps: integer('reps'),
    durationS: integer('duration_s'),
    loadKg: real('load_kg'),
    assistLabel: text('assist_label'),
    isWarmup: integer('is_warmup', { mode: 'boolean' }).notNull(),
    completedAt: text('completed_at').notNull(),
  },
  (table) => [index('session_sets_session_exercise').on(table.sessionExerciseId)],
);
