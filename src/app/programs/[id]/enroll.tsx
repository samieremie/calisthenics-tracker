import { useLocalSearchParams } from 'expo-router';
import { EnrollScreen } from '@/features/programs/EnrollScreen';

export default function EnrollRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EnrollScreen programId={id} />;
}
