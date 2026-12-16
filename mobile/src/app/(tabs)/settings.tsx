import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  CloseButton,
  go,
  Gradient,
  GradientText,
  Icon,
  Logo,
  RingAvatar,
  Screen,
  SheetModal,
  type IconName,
} from '@/components/engram';
import { C, G } from '@/constants/engram';
import { DEMO_USER } from '@/constants/demo';

const LANGUAGES = ['English', 'Filipino'] as const;

function GradientIcon({ name }: { name: IconName }) {
  return (
    <Gradient gradient={G.primaryDiag} style={styles.gIcon}>
      <Icon name={name} size={20} color="#FFFFFF" />
    </Gradient>
  );
}

function SettingRow({
  icon,
  title,
  subtitle,
  onPress,
  href,
  subtitleColor,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  onPress?: () => void;
  href?: Href;
  subtitleColor?: string;
}) {
  return (
    <Pressable
      onPress={onPress ?? (href ? () => go(href) : undefined)}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <GradientIcon name={icon} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={[styles.rowSub, subtitleColor ? { color: subtitleColor } : null]}>{subtitle}</Text>
      </View>
      <Icon name="chevronRight" size={26} color={C.lightText} />
    </Pressable>
  );
}

const ABOUT_ITEMS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'bookmark', title: 'AI DIARY', text: 'Write, reflect, and keep track.' },
  { icon: 'robot', title: 'AI Companion', text: 'Get motivation and support.' },
  { icon: 'shieldCheck', title: 'Keep Your Memory Safe', text: 'ENGRAM uses hash-chain verification to help detect changes to saved diary entries.' },
];

export default function SettingsScreen() {
  const [language, setLanguage] = useState<string>('English');
  const [languageOpen, setLanguageOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <Screen title="Settings" subtitle="Customize your experience.">
      <Pressable onPress={() => go('/profile')} style={({ pressed }) => [styles.profileCard, pressed && { opacity: 0.8 }]}>
        <RingAvatar size={66} />
        <View style={{ flex: 1 }}>
          <Text style={styles.profileName}>{DEMO_USER.name}</Text>
          <Text style={styles.profileEmail}>{DEMO_USER.email}</Text>
        </View>
        <Icon name="chevronRight" size={26} color={C.lightText} />
      </Pressable>

      <View style={styles.listCard}>
        <SettingRow icon="translate" title="Language" subtitle={`Select your language · ${language}`} onPress={() => setLanguageOpen(true)} />
        <SettingRow icon="edit" title="AI Writing Modes" subtitle="Enhance your writing without losing your voice." href="/writing-modes" />
        <SettingRow icon="memory" title="AI Memory Assistant" subtitle="Answers questions using fictional demo memories." href="/chat" />
        <SettingRow
          icon="alert"
          title="Security & Privacy"
          subtitle="Keep your memories safe."
          subtitleColor="#9AAACB"
          href="/security-privacy"
        />
        <SettingRow icon="alert" title="About ENGRAM" subtitle="App version 1.0.0" onPress={() => setAboutOpen(true)} />
      </View>

      {/* TODO: clear the session token before leaving */}
      <Pressable onPress={() => router.replace('/login')} style={({ pressed }) => [styles.logout, pressed && { opacity: 0.8 }]}>
        <Icon name="logout" size={30} color={C.logoutText} />
        <Text style={styles.logoutText}>Log out</Text>
        <Icon name="chevronRight" size={24} color={C.logoutText} />
      </Pressable>

      {/* Language picker */}
      <SheetModal visible={languageOpen} onClose={() => setLanguageOpen(false)}>
        <View style={styles.sheetHeader}>
          <GradientIcon name="translate" />
          <View style={{ flex: 1 }}>
            <Text style={styles.sheetTitle}>Language</Text>
            <Text style={styles.sheetSub}>Select your language</Text>
          </View>
          <CloseButton onPress={() => setLanguageOpen(false)} />
        </View>
        <View style={styles.langList}>
          {LANGUAGES.map((l) => (
            <Pressable
              key={l}
              accessibilityRole="radio"
              accessibilityState={{ selected: l === language }}
              onPress={() => {
                // TODO: wire to i18n once translations exist
                setLanguage(l);
                setLanguageOpen(false);
              }}
              style={styles.langItem}>
              <Text style={[styles.langText, l === language && { fontWeight: '800' }]}>{l}</Text>
              {l === language ? <Icon name="check" size={20} color="#111111" /> : null}
            </Pressable>
          ))}
        </View>
      </SheetModal>

      {/* About ENGRAM */}
      <SheetModal visible={aboutOpen} onClose={() => setAboutOpen(false)} style={{ alignItems: 'center' }}>
        <View style={styles.aboutHeader}>
          <Text style={styles.aboutTitle}>
            About <GradientText text="E.N.G.R.A.M" style={styles.aboutTitle} />
          </Text>
          <View style={styles.aboutClose}>
            <CloseButton color="#0AA0F0" onPress={() => setAboutOpen(false)} />
          </View>
        </View>
        <Logo size={96} />
        <GradientText text="ENGRAM" style={styles.aboutBrand} />
        <Text style={styles.aboutKicker}>AI DIARY</Text>
        <Text style={styles.aboutBlurb}>Your personal AI diary, designed to help you organize your thoughts.</Text>
        <View style={styles.aboutRule} />
        {ABOUT_ITEMS.map((it) => (
          <View key={it.title} style={styles.aboutItem}>
            <Icon name={it.icon} size={34} color={C.blue} />
            <View style={{ flex: 1 }}>
              <Text style={styles.aboutItemTitle}>{it.title}</Text>
              <Text style={styles.aboutItemText}>{it.text}</Text>
            </View>
          </View>
        ))}
        {/* Hidden developer entry (dev builds only): long-press the version to open the
            backend connection screen. Not shown or reachable in release builds. */}
        <Pressable
          disabled={!__DEV__}
          delayLongPress={1500}
          onLongPress={() => {
            setAboutOpen(false);
            go('/dev-connection');
          }}>
          <Text style={styles.aboutVersion}>App version 1.0.0</Text>
        </Pressable>
      </SheetModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: C.lightProfile,
    borderRadius: 26,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  profileName: { fontSize: 19, color: C.lightText, fontWeight: '500' },
  profileEmail: { fontSize: 15, color: '#7F8595' },

  listCard: { backgroundColor: C.lightCard, borderRadius: 26, paddingVertical: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: '#C9CED8' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 4 },
  gIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 17, color: C.lightText, fontWeight: '500' },
  rowSub: { fontSize: 13, color: C.lightMuted },

  logout: {
    marginTop: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: C.logoutBg,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#B88A8A',
    paddingVertical: 22,
    paddingHorizontal: 20,
  },
  logoutText: { flex: 1, color: C.logoutText, fontSize: 18, fontWeight: '500' },

  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  sheetTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
  sheetSub: { color: '#FFFFFF', fontSize: 14 },
  langList: { backgroundColor: '#D9D9D9', borderRadius: 22, paddingVertical: 6, marginHorizontal: 18 },
  langItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 18 },
  langText: { color: '#111111', fontSize: 15 },

  aboutHeader: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  aboutClose: { position: 'absolute', right: 0 },
  aboutTitle: { fontSize: 20, fontWeight: '900', color: '#FFFFFF' },
  aboutBrand: { fontSize: 46, fontWeight: '900', letterSpacing: 1, marginTop: 4 },
  aboutKicker: { color: '#FFFFFF', fontSize: 17, marginTop: -10 },
  aboutBlurb: { color: '#FFFFFF', fontSize: 15, textAlign: 'center', lineHeight: 22, paddingHorizontal: 20 },
  aboutRule: { height: 1, alignSelf: 'stretch', backgroundColor: '#555B6E', marginHorizontal: 16 },
  aboutItem: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1.5,
    borderColor: '#0A8CE0',
    backgroundColor: '#0C1331',
    borderRadius: 30,
    paddingVertical: 12,
    paddingHorizontal: 22,
  },
  aboutItemTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  aboutItemText: { color: '#9AA0AE', fontSize: 15 },
  aboutVersion: { color: C.textDim, fontSize: 12 },
});
