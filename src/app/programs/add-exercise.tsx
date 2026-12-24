import { eq } from 'drizzle-orm';
import { router, useLocalSearchParams } from 'expo-router';
import { getDb } from '@/db/client';
import { addItem } from '@/db/repositories/programs';
import { exercises } from '@/db/schema';
import { DEFAULT_TARGETS } from '@/domain/programs';
import { ExerciseLibrary } from '@/features/exercises/ExerciseLibrary';

export default function AddProgramExerciseRoute() {
  const { dayId } = useLocalSearchParams<{ dayId: string }>();
  return (
    <ExerciseLibrary
      onPick={async (exerciseId) => {
        const db = getDb();
        const exercise = db.select().from(exercises).where(eq(exercises.id, exerciseId)).get();
        await addItem(db, dayId, exerciseId, DEFAULT_TARGETS[exercise?.trackingType ?? 'reps']);
        router.back();
      }}
    />
  );
}
