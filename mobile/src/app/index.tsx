import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Backdrop, GradientText } from '@/components/engram';
import { C } from '@/constants/engram';

const APP_LOGO = require('@/assets/images/engram-splash.png');

/** Number of loading dots; one fills every DOT_MS, then the app opens the login screen. */
const DOTS = 5;
const DOT_MS = 1000;

/**
 * Branded loading screen shown when the app starts (also visible in Expo Go, whose own
 * "Bundling..." screen cannot be customised). The dots fill one per second; when the last
 * one is filled the app continues to the login screen.
 *
 * Skeleton has no auth state yet, so it always continues to the login screen.
 */
export default function LoadingScreen() {
  const [filled, setFilled] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setFilled((n) => Math.min(n + 1, DOTS)), DOT_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (filled < DOTS) return;
    // short pause so the last dot is visible before leaving
    const timer = setTimeout(() => router.replace('/login'), 300);
    return () => clearTimeout(timer);
  }, [filled]);

  return (
    <View style={styles.screen}>
      <Backdrop variant="auth" />
      <Image source={APP_LOGO} style={styles.logo} contentFit="contain" accessibilityLabel="ENGRAM logo" />
      <GradientText text="E.N.G.R.A.M" style={styles.brand} />
      <Text style={styles.tagline}>Alaala: My Personal AI Diary</Text>

      <View style={styles.loading} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: DOTS, now: filled }}>
        {Array.from({ length: DOTS }, (_, i) => (
          <View key={i} style={[styles.dot, i < filled && styles.dotFilled]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bgDeep, alignItems: 'center', justifyContent: 'center', gap: 10 },
  logo: { width: 88, height: 88 },
  brand: { fontSize: 24, fontWeight: '800', letterSpacing: 2, marginTop: 8 },
  tagline: { color: C.textSoft, fontSize: 14 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 36 },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: C.cyan },
  dotFilled: { backgroundColor: C.cyan },
});
