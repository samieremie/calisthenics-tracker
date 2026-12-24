import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database } from 'sql.js';

const FOLDER = path.join(__dirname, '../../drizzle');

function migrationStatements(index: number): string[] {
  const file = fs
    .readdirSync(FOLDER)
    .find((name) => name.startsWith(String(index).padStart(4, '0')) && name.endsWith('.sql'));
  if (!file) throw new Error(`No migration ${index}`);
  return fs.readFileSync(path.join(FOLDER, file), 'utf8').split('--> statement-breakpoint');
}

function applyUpTo(db: Database, from: number, to: number): void {
  for (let index = from; index <= to; index += 1) {
    for (const statement of migrationStatements(index)) db.run(statement);
  }
}

function rows(db: Database, sql: string): unknown[][] {
  return db.exec(sql)[0]?.values ?? [];
}

describe('upgrading a database that already holds data', () => {
  let db: Database;

  beforeEach(async () => {
    const SQL = await initSqlJs();
    db = new SQL.Database();
    db.run('PRAGMA foreign_keys = ON;');
    // The schema on the phone since the M1 and M2 build, with a finished and an open workout.
    applyUpTo(db, 0, 2);
    db.run(`
      INSERT INTO settings VALUES ('weight_unit', 'lb');
      INSERT INTO weight_entries VALUES ('w1', '2026-12-20', 72.5747792, 'fasted', 't', 't');
      INSERT INTO exercises (id, name, pattern, tracking_type, supports_load, is_custom)
        VALUES ('ex.push-up', 'Push-up', 'push', 'reps', 1, 0);
      INSERT INTO sessions (id, title, local_date, started_at, ended_at, status, effort, notes)
        VALUES ('s1', 'Quick workout', '2026-12-20', 't', 't', 'completed', 8, 'Felt strong'),
               ('s2', 'Quick workout', '2026-12-24', 't', NULL, 'in_progress', NULL, NULL);
      INSERT INTO session_exercises (id, session_id, exercise_id, position)
        VALUES ('e1', 's1', 'ex.push-up', 0), ('e2', 's2', 'ex.push-up', 0);
      INSERT INTO session_sets (id, session_exercise_id, position, reps, load_kg, is_warmup, completed_at)
        VALUES ('x1', 'e1', 0, 12, 5.5, 0, 't'), ('x2', 'e2', 0, 10, NULL, 0, 't');
    `);
    applyUpTo(db, 3, 3);
  });
  afterEach(() => db.close());

  it('keeps weight entries and settings exactly', () => {
    expect(rows(db, 'SELECT local_date, weight_kg, note FROM weight_entries')).toEqual([
      ['2026-12-20', 72.5747792, 'fasted'],
    ]);
    expect(rows(db, "SELECT value FROM settings WHERE key = 'weight_unit'")).toEqual([['lb']]);
  });

  it('keeps workouts and sets, including one still in progress', () => {
    expect(rows(db, 'SELECT id, status, effort, notes FROM sessions ORDER BY id')).toEqual([
      ['s1', 'completed', 8, 'Felt strong'],
      ['s2', 'in_progress', null, null],
    ]);
    expect(rows(db, 'SELECT id, reps, load_kg FROM session_sets ORDER BY id')).toEqual([
      ['x1', 12, 5.5],
      ['x2', 10, null],
    ]);
  });

  it('treats old workouts as quick workouts with no targets', () => {
    expect(rows(db, 'SELECT enrollment_id, program_day_id FROM sessions')).toEqual([
      [null, null],
      [null, null],
    ]);
    expect(rows(db, 'SELECT slot_key, target_sets, rest_seconds FROM session_exercises')).toEqual([
      [null, null, null],
      [null, null, null],
    ]);
  });

  it('keeps a workout when the program day it came from is deleted', () => {
    db.run(`
      INSERT INTO programs (id, name, source, created_at) VALUES ('p', 'Plan', 'custom', 't');
      INSERT INTO program_weeks VALUES ('w', 'p', 1, 0);
      INSERT INTO program_days VALUES ('d', 'w', 0, 'Push');
      INSERT INTO enrollments (id, program_id, started_on, training_weekdays, status)
        VALUES ('n', 'p', 't', '[]', 'completed');
      UPDATE sessions SET program_day_id = 'd', enrollment_id = 'n' WHERE id = 's1';
      DELETE FROM program_days WHERE id = 'd';
    `);
    expect(
      rows(db, "SELECT status, program_day_id, enrollment_id FROM sessions WHERE id = 's1'"),
    ).toEqual([['completed', null, 'n']]);
  });

  it('still allows only one workout in progress', () => {
    expect(() =>
      db.run(
        `INSERT INTO sessions (id, title, local_date, started_at, status)
         VALUES ('s3', 'x', 'd', 't', 'in_progress')`,
      ),
    ).toThrow();
  });
});
