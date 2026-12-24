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
    /** Both null for a quick workout. */
    enrollmentId: text('enrollment_id').references(() => enrollments.id, { onDelete: 'set null' }),
    programDayId: text('program_day_id').references(() => programDays.id, {
      onDelete: 'set null',
    }),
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
    // Copied from the program when the session starts, so later edits never rewrite history.
    slotKey: text('slot_key'),
    targetSets: integer('target_sets'),
    targetMin: integer('target_min'),
    targetMax: integer('target_max'),
    targetLoadKg: real('target_load_kg'),
    restSeconds: integer('rest_seconds'),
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

export const programs = sqliteTable('programs', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  source: text('source', { enum: ['starter', 'custom'] }).notNull(),
  createdAt: text('created_at').notNull(),
  archivedAt: text('archived_at'),
});

export const programWeeks = sqliteTable(
  'program_weeks',
  {
    id: text('id').primaryKey(),
    programId: text('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    weekNumber: integer('week_number').notNull(),
    isDeload: integer('is_deload', { mode: 'boolean' }).notNull(),
  },
  (table) => [index('program_weeks_program').on(table.programId)],
);

export const programDays = sqliteTable(
  'program_days',
  {
    id: text('id').primaryKey(),
    programWeekId: text('program_week_id')
      .notNull()
      .references(() => programWeeks.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    title: text('title').notNull(),
  },
  (table) => [index('program_days_week').on(table.programWeekId)],
);

export const programDayItems = sqliteTable(
  'program_day_items',
  {
    id: text('id').primaryKey(),
    programDayId: text('program_day_id')
      .notNull()
      .references(() => programDays.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    /** Identifies the same exercise slot across weeks, and is kept when a week is copied. */
    slotKey: text('slot_key').notNull(),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    targetSets: integer('target_sets').notNull(),
    targetMin: integer('target_min').notNull(),
    targetMax: integer('target_max').notNull(),
    targetLoadKg: real('target_load_kg'),
    /** Null means use the default rest from settings. */
    restSeconds: integer('rest_seconds'),
    notes: text('notes'),
  },
  (table) => [index('program_day_items_day').on(table.programDayId)],
);

export const enrollments = sqliteTable(
  'enrollments',
  {
    id: text('id').primaryKey(),
    programId: text('program_id')
      .notNull()
      .references(() => programs.id),
    startedOn: text('started_on').notNull(),
    /** JSON array of weekdays, 0 for Sunday to 6 for Saturday. */
    trainingWeekdays: text('training_weekdays').notNull(),
    nextProgramDayId: text('next_program_day_id').references(() => programDays.id, {
      onDelete: 'set null',
    }),
    status: text('status', { enum: ['active', 'completed', 'abandoned'] }).notNull(),
    endedOn: text('ended_on'),
  },
  (table) => [
    // The database itself guarantees only one program can be active.
    uniqueIndex('enrollments_one_active')
      .on(table.status)
      .where(sql`${table.status} = 'active'`),
  ],
);
