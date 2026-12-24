import { asc, desc, eq, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';
import { getDb } from '@/db/client';
import type { ProgramDay, ProgramDayItem, ProgramWeek } from '@/db/repositories/programs';
import { enrollments, programDayItems, programDays, programs, programWeeks } from '@/db/schema';

export type DayTree = { day: ProgramDay; items: ProgramDayItem[] };
export type WeekTree = { week: ProgramWeek; days: DayTree[] };

export function usePrograms() {
  const { data } = useLiveQuery(
    getDb()
      .select()
      .from(programs)
      .where(isNull(programs.archivedAt))
      .orderBy(desc(programs.createdAt)),
  );
  return data;
}

export function useActiveEnrollment() {
  const { data } = useLiveQuery(
    getDb().select().from(enrollments).where(eq(enrollments.status, 'active')),
  );
  return data[0];
}

export function useEnrollment(enrollmentId: string | null | undefined) {
  const { data } = useLiveQuery(
    getDb()
      .select()
      .from(enrollments)
      .where(eq(enrollments.id, enrollmentId ?? '')),
    [enrollmentId],
  );
  return data[0];
}

// useLiveQuery only watches a query's main table, so each table gets its own query.
export function useProgramTree(programId: string | null | undefined) {
  const db = getDb();
  const id = programId ?? '';
  const program = useLiveQuery(db.select().from(programs).where(eq(programs.id, id)), [id]);
  const weeks = useLiveQuery(
    db
      .select()
      .from(programWeeks)
      .where(eq(programWeeks.programId, id))
      .orderBy(asc(programWeeks.weekNumber)),
    [id],
  );
  const days = useLiveQuery(
    db
      .select({ day: programDays })
      .from(programDays)
      .innerJoin(programWeeks, eq(programDays.programWeekId, programWeeks.id))
      .where(eq(programWeeks.programId, id))
      .orderBy(asc(programDays.position)),
    [id],
  );
  const items = useLiveQuery(
    db
      .select({ item: programDayItems })
      .from(programDayItems)
      .innerJoin(programDays, eq(programDayItems.programDayId, programDays.id))
      .innerJoin(programWeeks, eq(programDays.programWeekId, programWeeks.id))
      .where(eq(programWeeks.programId, id))
      .orderBy(asc(programDayItems.position)),
    [id],
  );

  const tree = useMemo<WeekTree[]>(
    () =>
      weeks.data.map((week) => ({
        week,
        days: days.data
          .filter(({ day }) => day.programWeekId === week.id)
          .map(({ day }) => ({
            day,
            items: items.data.filter(({ item }) => item.programDayId === day.id).map((r) => r.item),
          })),
      })),
    [weeks.data, days.data, items.data],
  );

  return {
    program: program.data[0],
    loaded: program.updatedAt !== undefined,
    tree,
  };
}
