import { Tabs } from 'expo-router';

import { EngramTabBar } from '@/components/engram/tab-bar';
import { C } from '@/constants/engram';

/**
 * Five visible tabs (Home, Legacy, AI Chat, Diary, Settings) drawn by the custom
 * EngramTabBar. Every other screen lives in this folder too but is hidden from the bar
 * (href: null), so the bottom bar stays visible on detail screens like the design.
 */
const HIDDEN_SCREENS = [
  'profile',
  'edit-profile',
  'security-privacy',
  'add-beneficiary',
  'beneficiary-access',
  'access-rule',
  'apl-validation',
  'create-legacy-lesson',
  'release-status',
  'diary-editor',
  'writing-modes',
  'diary-timeline',
  'entry-details',
  'authorized-source',
] as const;

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <EngramTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="legacy" options={{ title: 'Legacy' }} />
      <Tabs.Screen name="chat" options={{ title: 'AI Chat' }} />
      <Tabs.Screen name="diary" options={{ title: 'Diary' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
      {HIDDEN_SCREENS.map((name) => (
        <Tabs.Screen key={name} name={name} options={{ href: null }} />
      ))}
    </Tabs>
  );
}
