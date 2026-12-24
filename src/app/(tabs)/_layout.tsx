import { Ionicons } from '@expo/vector-icons';
import { Link, Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';
import { useTheme } from '@/theme/useTheme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Today', icon: 'today-outline' },
  { name: 'progress', title: 'Progress', icon: 'stats-chart-outline' },
  { name: 'programs', title: 'Programs', icon: 'calendar-outline' },
  { name: 'skills', title: 'Skills', icon: 'trophy-outline' },
  { name: 'weight', title: 'Weight', icon: 'scale-outline' },
];

export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.series1,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.gridline },
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.textPrimary,
        // The default border comes from the light navigation theme, so it glares in dark mode.
        headerShadowVisible: false,
        headerRight: () => (
          <Link href="/settings" asChild>
            <Pressable
              testID="open-settings"
              accessibilityRole="button"
              accessibilityLabel="Settings"
              hitSlop={8}
              style={{ paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' }}
            >
              <Ionicons name="settings-outline" size={22} color={theme.textPrimary} />
            </Pressable>
          </Link>
        ),
      }}
    >
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, size }) => (
              <Ionicons name={icon} color={color as string} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
