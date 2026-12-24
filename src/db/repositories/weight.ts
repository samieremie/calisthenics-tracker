import { asc, eq } from 'drizzle-orm';
import type { LocalDate } from '@/domain/dates';
import { newId } from '../ids';
import { weightEntries } from '../schema';
import type { Db } from '../types';

export type WeightEntry = typeof weightEntries.$inferSelect;

export async function listWeightEntries(db: Db): Promise<WeightEntry[]> {
  return db.select().from(weightEntries).orderBy(asc(weightEntries.localDate));
}

/** One entry per calendar day: saving a date that already has one replaces it. */
export async function saveWeightEntry(
  db: Db,
  entry: { localDate: LocalDate; weightKg: number; note?: string | null },
  now: Date = new Date(),
): Promise<void> {
  const note = entry.note?.trim() || null;
  const timestamp = now.toISOString();
  await db
    .insert(weightEntries)
    .values({
      id: newId(),
      localDate: entry.localDate,
      weightKg: entry.weightKg,
      note,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .onConflictDoUpdate({
      target: weightEntries.localDate,
      set: { weightKg: entry.weightKg, note, updatedAt: timestamp },
    });
}

export async function deleteWeightEntry(db: Db, localDate: LocalDate): Promise<void> {
  await db.delete(weightEntries).where(eq(weightEntries.localDate, localDate));
}
