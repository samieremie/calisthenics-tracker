import { useLocalSearchParams } from 'expo-router';
import { SummaryScreen } from '@/features/workout/SummaryScreen';

export default function SummaryRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  return <SummaryScreen sessionId={sessionId} />;
}
