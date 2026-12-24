import { useColorScheme } from 'react-native';
import { darkTokens, lightTokens, type ThemeTokens } from './tokens';

export function useTheme(): ThemeTokens {
  return useColorScheme() === 'dark' ? darkTokens : lightTokens;
}
