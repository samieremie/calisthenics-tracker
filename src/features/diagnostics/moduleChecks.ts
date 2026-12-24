import { Platform } from 'react-native';

export type CheckResult = { name: string; ok: boolean; detail?: string };
type Check = { name: string; run: () => void | Promise<void> };

/**
 * M0 check: proves each native module the plan relies on really works in Expo Go.
 * Nothing here prompts for permission. Modules load inside each check, so one
 * failure is reported on its own rather than crashing the app at startup.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const checks: Check[] = [
  {
    name: 'expo-crypto',
    run: () => {
      const id = require('expo-crypto').randomUUID();
      if (typeof id !== 'string' || id.length !== 36) throw new Error('bad UUID');
    },
  },
  { name: 'expo-localization', run: () => void require('expo-localization').getLocales() },
  { name: 'expo-haptics', run: () => require('expo-haptics').selectionAsync() },
  {
    name: 'expo-keep-awake',
    run: async () => {
      await require('expo-keep-awake').isAvailableAsync();
    },
  },
  {
    name: 'expo-sharing',
    run: async () => {
      await require('expo-sharing').isAvailableAsync();
    },
  },
  {
    name: 'expo-document-picker',
    run: () => {
      if (typeof require('expo-document-picker').getDocumentAsync !== 'function') {
        throw new Error('missing getDocumentAsync');
      }
    },
  },
  {
    name: 'expo-file-system',
    run: () => {
      if (!require('expo-file-system').Paths.document) throw new Error('no document directory');
    },
  },
  {
    name: 'expo-notifications',
    run: async () => {
      await require('expo-notifications').getPermissionsAsync();
    },
  },
  { name: 'react-native-svg', run: () => void require('react-native-svg').Svg },
  { name: 'react-native-reanimated', run: () => void require('react-native-reanimated').default },
  {
    name: 'react-native-gesture-handler',
    run: () => void require('react-native-gesture-handler').Gesture,
  },
];
/* eslint-enable @typescript-eslint/no-require-imports */

// These have no working web implementation, and the web preview isn't a target for them.
const NATIVE_ONLY = new Set(['expo-haptics', 'expo-notifications']);

export async function runModuleChecks(): Promise<CheckResult[]> {
  const active = checks.filter((c) => Platform.OS !== 'web' || !NATIVE_ONLY.has(c.name));
  return Promise.all(
    active.map(async ({ name, run }) => {
      try {
        await run();
        return { name, ok: true };
      } catch (error) {
        return { name, ok: false, detail: error instanceof Error ? error.message : String(error) };
      }
    }),
  );
}
