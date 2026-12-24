import { useLocalSearchParams } from 'expo-router';
import { ProgramDetailScreen } from '@/features/programs/ProgramDetailScreen';

export default function ProgramDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProgramDetailScreen programId={id} />;
}
