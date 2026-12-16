import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AuthButton, AuthScreen, Checkbox, GradientText, Icon, type IconName } from '@/components/engram';
import { C } from '@/constants/engram';

const POINTS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'bookOpen',
    title: 'Your memories, organized',
    text: 'Write and revisit your diary entries, preserve your original words, and explore the AI memory assistant using fictional demo memories.',
  },
  {
    icon: 'shieldCheck',
    title: 'Your privacy, your rules',
    text: 'ENGRAM is designed to deny access by default. Beneficiary access controls are still in development. The current AI assistant uses fictional demo memories only.',
  },
  {
    icon: 'alert',
    title: 'Not a Legal Will',
    text: 'ENGRAM is designed for personal memories and legacy preferences. It does not create or replace a legally valid will or other formal legal document.',
  },
];

/** "What is E.N.G.R.A.M?" — shown after sign up; the user must acknowledge it is not a legal will. */
export default function WelcomeScreen() {
  const [acknowledged, setAcknowledged] = useState(false);

  return (
    <AuthScreen logoTop>
      <View style={{ alignItems: 'center', gap: 4, marginTop: -16 }}>
        <Text style={styles.heading}>
          What is <GradientText text="E.N.G.R.A.M" from={[10, 140, 255]} to={[161, 11, 224]} style={styles.heading} /> ?
        </Text>
        <Text style={styles.sub}>Your personal AI diary for memories and reflections.</Text>
      </View>

      <View style={styles.panel}>
        {POINTS.map((p, i) => (
          <View key={p.title} style={[styles.point, i > 0 && styles.pointDivider]}>
            <Icon name={p.icon} size={42} color={C.cyan} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.pointTitle}>{p.title}</Text>
              <Text style={styles.pointText}>{p.text}</Text>
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.ackLabel}>Acknowledgment Checkbox</Text>
      <Checkbox
        checked={acknowledged}
        onChange={setAcknowledged}
        label="I understand what ENGRAM is and acknowledge that it is not a legal will."
      />

      <View style={{ height: 24 }} />
      {/* TODO: call the backend register endpoint with the sign-up details + acknowledgment */}
      <AuthButton label="Create Account" disabled={!acknowledged} onPress={() => router.replace('/home')} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 24, fontWeight: '700', color: '#B9C0D6', textAlign: 'center' },
  sub: { fontSize: 13, color: C.textMuted, textAlign: 'center' },
  panel: {
    marginTop: 18,
    marginHorizontal: -12,
    borderWidth: 1.5,
    borderColor: C.cyan,
    borderRadius: 22,
    backgroundColor: '#112650',
    paddingHorizontal: 14,
  },
  point: { flexDirection: 'row', gap: 16, paddingVertical: 16, alignItems: 'center' },
  pointDivider: { borderTopWidth: 1, borderTopColor: '#3A4A75' },
  pointTitle: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  pointText: { fontSize: 12.5, lineHeight: 17, color: '#A8B2CC' },
  ackLabel: { marginTop: 22, marginHorizontal: -28, fontSize: 15, color: '#FFFFFF', fontWeight: '600' },
});
