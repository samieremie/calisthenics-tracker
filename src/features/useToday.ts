import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { toLocalDate, type LocalDate } from '@/domain/dates';

/** Today's date, refreshed when the app returns to the foreground, so it's right after midnight. */
export function useToday(): LocalDate {
  const [today, setToday] = useState(() => toLocalDate(new Date()));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(toLocalDate(new Date()));
    });
    return () => subscription.remove();
  }, []);
  return today;
}
