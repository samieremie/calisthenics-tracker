import { EXERCISE_CONTENT_VERSION, SEED_EXERCISES } from '@/content/exercises';
import {
  archiveExercise,
  createExercise,
  listExercises,
  seedExercises,
} from '@/db/repositories/exercises';
import { getSetting } from '@/db/repositories/settings';
import { exercises } from '@/db/schema';
import type { Db } from '@/db/types';
import { eq } from 'drizzle-orm';
import { createTestDb } from '../helpers/testDb';

let mockId = 0;
jest.mock('@/db/ids', () => ({ newId: () => `id-${(mockId += 1)}` }));

const custom = {
  name: 'Towel row',
  pattern: 'pull' as const,
  trackingType: 'reps' as const,
  supportsLoad: false,
};

describe('exercise content', () => {
  it('has unique IDs and names', () => {
    expect(new Set(SEED_EXERCISES.map((e) => e.id)).size).toBe(SEED_EXERCISES.length);
    const names = SEED_EXERCISES.map((e) => e.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('exercises repository', () => {
  let db: Db;
  let close: () => void;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });
  afterEach(() => close());

  it('seeds all built-in exercises, sorted by name', async () => {
    await seedExercises(db);
    const rows = await listExercises(db);
    expect(rows).toHaveLength(SEED_EXERCISES.length);
    const names = rows.map((r) => r.name);
    expect(names).toEqual([...names].sort((a, b) => (a < b ? -1 : 1)));
    expect(await getSetting(db, 'exercise_content_version')).toBe(String(EXERCISE_CONTENT_VERSION));
  });

  it('can seed twice without duplicating or overwriting', async () => {
    await seedExercises(db);
    await db.update(exercises).set({ name: 'My push-up' }).where(eq(exercises.id, 'ex.push-up'));
    await seedExercises(db);
    const rows = await listExercises(db);
    expect(rows).toHaveLength(SEED_EXERCISES.length);
    expect(rows.find((r) => r.id === 'ex.push-up')?.name).toBe('My push-up');
  });

  it('creates a custom exercise with a trimmed name', async () => {
    const result = await createExercise(db, { ...custom, name: '  Towel row ' });
    expect(result.ok).toBe(true);
    const [row] = await listExercises(db);
    expect(row).toMatchObject({ name: 'Towel row', isCustom: true, archivedAt: null });
  });

  it('rejects blank and duplicate names, ignoring case', async () => {
    await seedExercises(db);
    expect(await createExercise(db, { ...custom, name: '  ' })).toEqual({
      ok: false,
      message: 'Enter a name',
    });
    expect(await createExercise(db, { ...custom, name: 'PUSH-UP' })).toEqual({
      ok: false,
      message: 'An exercise with this name already exists',
    });
  });

  it('hides archived exercises and frees up their name', async () => {
    const result = await createExercise(db, custom);
    if (!result.ok) throw new Error('expected success');
    await archiveExercise(db, result.id);
    expect(await listExercises(db)).toHaveLength(0);
    expect((await createExercise(db, custom)).ok).toBe(true);
  });
});
