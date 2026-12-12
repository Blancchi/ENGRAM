import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, Backdrop, Checkbox, GradientText, Logo } from '@/components/engram';
import { DisclaimerDetailsModal, LegalDisclaimerCard } from '@/components/engram/disclaimer';
import { DISCLAIMER_ACK_LABEL } from '@/constants/disclaimer';
import { C, R } from '@/constants/engram';

/**
 * "Before You Continue": shown right after a successful log in, before Home.
 * The user must acknowledge that a Letter of Wishes is not a legal will or legal advice.
 *
 * Separate from the sign-up "What is E.N.G.R.A.M?" screen (welcome.tsx), which stays as is.
 */
export default function DisclaimerScreen() {
  const [acknowledged, setAcknowledged] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const continueToApp = () => {
    if (!acknowledged) return;
    // TODO: record the acknowledgment (with timestamp) through the backend once auth exists.
    router.replace('/home');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <Backdrop variant="auth" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Logo size={64} variant="outlined" />
          <Text style={styles.title} accessibilityRole="header">
            Before You <GradientText text="Continue" from={[10, 140, 255]} to={[161, 11, 224]} style={styles.title} />
          </Text>
          <Text style={styles.subtitle}>A quick reminder about your personal memories and Letter of Wishes.</Text>
        </View>

        <LegalDisclaimerCard onViewDetails={() => setDetailsOpen(true)} />

        <View style={[styles.ackBox, acknowledged && styles.ackBoxChecked]}>
          <Text style={styles.ackHeading}>Acknowledgment</Text>
          <Checkbox checked={acknowledged} onChange={setAcknowledged} label={DISCLAIMER_ACK_LABEL} />
        </View>

        <View style={styles.actions}>
          <AuthButton label="Continue to ENGRAM" disabled={!acknowledged} onPress={continueToApp} />
          <Text style={styles.hint} accessibilityLiveRegion="polite">
            {acknowledged ? 'Thank you. You can now continue.' : 'Check the acknowledgment above to continue.'}
          </Text>
        </View>

        <Text style={styles.footnote}>Your memories stay private until access is authorized.</Text>
      </ScrollView>

      <DisclaimerDetailsModal visible={detailsOpen} onClose={() => setDetailsOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bgDeep },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 28,
    gap: 18,
  },
  hero: { alignItems: 'center', gap: 8, marginBottom: 4 },
  title: { fontSize: 28, fontWeight: '800', color: C.text, textAlign: 'center', marginTop: 10 },
  subtitle: { fontSize: 14, lineHeight: 20, color: C.textMuted, textAlign: 'center', maxWidth: 320 },
  ackBox: {
    borderWidth: 1.5,
    borderColor: C.cardBorder,
    borderRadius: R.lg,
    backgroundColor: '#0A1230',
    padding: 16,
    gap: 10,
  },
  ackBoxChecked: { borderColor: C.cyan },
  ackHeading: { fontSize: 13, fontWeight: '800', letterSpacing: 0.4, color: C.cyan, textTransform: 'uppercase' },
  actions: { gap: 10, marginTop: 4 },
  hint: { fontSize: 13, color: C.textMuted, textAlign: 'center' },
  footnote: { fontSize: 13, color: C.cyan, textAlign: 'center', marginTop: 4 },
});
