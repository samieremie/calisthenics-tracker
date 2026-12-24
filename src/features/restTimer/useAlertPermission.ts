import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { getAlertPermission, requestAlertPermission, type AlertPermission } from './notifications';

/** Rechecks on returning to the app, since the choice can be changed in iPhone Settings. */
export function useAlertPermission() {
  const [permission, setPermission] = useState<AlertPermission | null>(null);

  useEffect(() => {
    const refresh = () => void getAlertPermission().then(setPermission);
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, []);

  const request = useCallback(async () => {
    const result = await requestAlertPermission();
    setPermission(result);
    return result;
  }, []);

  return { permission, request };
}
