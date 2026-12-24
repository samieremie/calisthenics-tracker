import { getSetting, incrementSetting, setSetting } from '@/db/repositories/settings';
import type { Db } from '@/db/types';
import { createTestDb } from '../helpers/testDb';

describe('settings repository', () => {
  let db: Db;
  let close: () => void;

  beforeEach(async () => {
    ({ db, close } = await createTestDb());
  });
  afterEach(() => close());

  it('returns null for a missing key', async () => {
    expect(await getSetting(db, 'missing')).toBeNull();
  });

  it('stores a value and overwrites it on a second write', async () => {
    await setSetting(db, 'weight_unit', 'kg');
    await setSetting(db, 'weight_unit', 'lb');
    expect(await getSetting(db, 'weight_unit')).toBe('lb');
  });

  it('counts up from 1, including past 9 where text and number ordering differ', async () => {
    for (let i = 0; i < 11; i += 1) await incrementSetting(db, 'count');
    expect(await getSetting(db, 'count')).toBe('11');
  });
});
