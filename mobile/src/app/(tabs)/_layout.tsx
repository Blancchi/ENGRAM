import { Tabs } from 'expo-router';

import { EngramTabBar } from '@/components/engram/tab-bar';
import { C } from '@/constants/engram';

/**
 * Five visible tabs (Home, Legacy, AI Chat, Diary, Settings) drawn by the custom
 * EngramTabBar. Every other screen lives in this folder too, so the bottom bar stays
 * visible on detail screens like the design.
 *
 * The detail screens must NOT use `href: null`: that makes a route unreachable, so
 * router.push('/add-beneficiary') falls back to the first tab (Home). EngramTabBar only
 * draws the five TABS it lists, so the detail screens never appear in the bar anyway.
 *
 * backBehavior="history" makes goBack() and Android's back button return to the screen the
 * user came from, instead of always jumping to the first tab. The on-screen BackButton
 * instead opens the screen named in its label.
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
  'dev-connection',
] as const;

export default function TabsLayout() {
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <EngramTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="legacy" options={{ title: 'Legacy' }} />
      <Tabs.Screen name="chat" options={{ title: 'AI Chat' }} />
      <Tabs.Screen name="diary" options={{ title: 'Diary' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
      {HIDDEN_SCREENS.map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}
