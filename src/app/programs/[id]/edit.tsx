import { useLocalSearchParams } from 'expo-router';
import { ProgramEditScreen } from '@/features/programs/ProgramEditScreen';

export default function ProgramEditRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProgramEditScreen programId={id} />;
}
