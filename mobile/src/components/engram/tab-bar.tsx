import type { BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { C, G } from '@/constants/engram';

import { Gradient, GradientBorder } from './index';
import { Icon, type IconName } from './icon';

/** The five visible tabs, in bar order. `chat` is the raised center button. */
const TABS: { name: string; icon: IconName; label: string }[] = [
  { name: 'home', icon: 'home', label: 'Home' },
  { name: 'legacy', icon: 'list', label: 'Legacy' },
  { name: 'chat', icon: 'chat', label: 'AI Chat' },
  { name: 'diary', icon: 'book', label: 'Diary' },
  { name: 'settings', icon: 'settings', label: 'Settings' },
];

/** Hidden detail screens highlight the tab they belong to. */
const SECTION: Record<string, string> = {
  'add-beneficiary': 'legacy',
  'beneficiary-access': 'legacy',
  'access-rule': 'legacy',
  'apl-validation': 'legacy',
  'create-legacy-lesson': 'legacy',
  'release-status': 'legacy',
  'diary-editor': 'diary',
  'writing-modes': 'diary',
  'diary-timeline': 'diary',
  'entry-details': 'diary',
  'authorized-source': 'diary',
  'security-privacy': 'settings',
  profile: '',
  'edit-profile': '',
};

export function EngramTabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const currentName = state.routes[state.index]?.name ?? '';
  const activeTab = SECTION[currentName] ?? currentName;

  const open = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (route) navigateToTab(route.key);
  };

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <GradientBorder
        gradient={G.tabBorder}
        width={2}
        radius={34}
        fill="#07071A"
        style={styles.barOuter}
        innerStyle={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {TABS.map((tab) => {
          const active = tab.name === activeTab;
          if (tab.name === 'chat') return <View key={tab.name} style={styles.slot} />;
          return (
            <Pressable
              key={tab.name}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: active }}
              onPress={() => open(tab.name)}
              style={styles.slot}>
              <Icon name={tab.icon} size={28} color={tab.name === 'diary' ? C.cyan : active ? '#D9DEEE' : '#A9B0C6'} />
              {active ? <Gradient style={styles.indicator} /> : <View style={styles.indicatorSpace} />}
            </Pressable>
          );
        })}
      </GradientBorder>

      <Pressable
        accessibilityRole="tab"
        accessibilityLabel="AI Chat"
        accessibilityState={{ selected: activeTab === 'chat' }}
        onPress={() => open('chat')}
        style={styles.centerRing}>
        <Gradient gradient={G.primaryDiag} style={styles.centerBtn}>
          <Icon name="chat" size={28} color="#FFFFFF" />
        </Gradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: "transparent", paddingTop: 30, marginTop: -30 },
  barOuter: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: 0 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 18,
    paddingHorizontal: 12,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  slot: { flex: 1, alignItems: 'center', gap: 8 },
  indicator: { width: 38, height: 4, borderRadius: 2 },
  indicatorSpace: { height: 4 },
  centerRing: {
    position: 'absolute',
    top: 0,
    alignSelf: 'center',
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: C.blue,
    backgroundColor: '#050617',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBtn: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
});
