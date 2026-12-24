import { router, useLocalSearchParams } from 'expo-router';
import { getDb } from '@/db/client';
import { addExerciseToSession, swapSessionExercise } from '@/db/repositories/sessions';
import { ExerciseLibrary } from '@/features/exercises/ExerciseLibrary';

export default function AddExerciseRoute() {
  const { sessionId, replace } = useLocalSearchParams<{ sessionId: string; replace?: string }>();
  return (
    <ExerciseLibrary
      onPick={async (exerciseId) => {
        if (replace) await swapSessionExercise(getDb(), replace, exerciseId);
        else await addExerciseToSession(getDb(), sessionId, exerciseId);
        router.back();
      }}
    />
  );
}
