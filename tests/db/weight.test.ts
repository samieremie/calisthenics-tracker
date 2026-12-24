import { deleteWeightEntry, listWeightEntries, saveWeightEntry } from '@/db/repositories/weight';
import type { Db } from '@/db/types';
import { createTestDb } from '../helpers/testDb';

let mockId = 0;
jest.mock('@/db/ids', () => ({ newId: () => `id-${(mockId += 1)}` }));

describe('weight repository', () => {
  let db: Db;
  let close: () => void;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });
  afterEach(() => close());

  it('lists entries oldest first', async () => {
    await saveWeightEntry(db, { localDate: '2026-03-02', weightKg: 71 });
    await saveWeightEntry(db, { localDate: '2026-03-01', weightKg: 70 });
    const rows = await listWeightEntries(db);
    expect(rows.map((r) => r.localDate)).toEqual(['2026-03-01', '2026-03-02']);
  });

  it('stores kg at full precision', async () => {
    const precise = 160 * 0.45359237;
    await saveWeightEntry(db, { localDate: '2026-03-01', weightKg: precise });
    expect((await listWeightEntries(db))[0].weightKg).toBe(precise);
  });

  it('replaces the entry when a date is saved twice, keeping its id and creation time', async () => {
    await saveWeightEntry(
      db,
      { localDate: '2026-03-01', weightKg: 70, note: 'first' },
      new Date('2026-03-01T08:00:00Z'),
    );
    const [before] = await listWeightEntries(db);
    await saveWeightEntry(
      db,
      { localDate: '2026-03-01', weightKg: 71 },
      new Date('2026-03-01T20:00:00Z'),
    );
    const rows = await listWeightEntries(db);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: before.id,
      weightKg: 71,
      note: null,
      createdAt: '2026-03-01T08:00:00.000Z',
      updatedAt: '2026-03-01T20:00:00.000Z',
    });
  });

  it('treats a blank note as no note', async () => {
    await saveWeightEntry(db, { localDate: '2026-03-01', weightKg: 70, note: '   ' });
    expect((await listWeightEntries(db))[0].note).toBeNull();
  });

  it('deletes only the given date', async () => {
    await saveWeightEntry(db, { localDate: '2026-03-01', weightKg: 70 });
    await saveWeightEntry(db, { localDate: '2026-03-02', weightKg: 71 });
    await deleteWeightEntry(db, '2026-03-01');
    expect((await listWeightEntries(db)).map((r) => r.localDate)).toEqual(['2026-03-02']);
  });
});
