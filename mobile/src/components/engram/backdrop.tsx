import { Image, type ImageStyle } from 'expo-image';
import { StyleSheet, View, type ViewStyle } from 'react-native';

const TRACE_BLUE = require('@/assets/images/trace-blue.png');
const TRACE_PURPLE = require('@/assets/images/trace-purple.png');
const TRACE_RATIO = 422 / 406;

/** Neon "circuit trace" artwork, positioned absolutely in a corner. */
function Trace({ source, size, style }: { source: number; size: number; style: ImageStyle }) {
  return (
    <Image
      source={source}
      contentFit="contain"
      style={[{ position: 'absolute', width: size, height: size / TRACE_RATIO }, style]}
    />
  );
}

function Glow({ style, rgb, alpha = 0.35 }: { style: ViewStyle; rgb: string; alpha?: number }) {
  return (
    <View
      style={[
        {
          position: 'absolute',
          borderRadius: 999,
          backgroundImage: `radial-gradient(circle at center, rgba(${rgb},${alpha}) 0%, rgba(${rgb},0) 70%)`,
        },
        style,
      ]}
    />
  );
}

/**
 * Decorative background: blue glow + circuit traces top-left, purple bottom-right.
 * `variant="auth"` is the stronger corner treatment used on login/sign up.
 */
export function Backdrop({ variant = 'app' }: { variant?: 'app' | 'auth' }) {
  if (variant === 'auth') {
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
        <Glow rgb="10,120,255" alpha={0.55} style={{ top: -160, left: -200, width: 420, height: 520 }} />
        <Glow rgb="10,120,255" alpha={0.3} style={{ bottom: -200, left: -220, width: 380, height: 420 }} />
        <Glow rgb="161,11,224" alpha={0.5} style={{ bottom: -180, right: -200, width: 420, height: 520 }} />
        <Trace source={TRACE_BLUE} size={170} style={{ top: -24, left: -36 }} />
        <Trace source={TRACE_PURPLE} size={170} style={{ bottom: -24, right: -36 }} />
      </View>
    );
  }
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Glow rgb="10,90,200" alpha={0.28} style={{ top: -200, left: -200, width: 460, height: 460 }} />
      <Glow rgb="40,60,140" alpha={0.18} style={{ bottom: -120, right: -160, width: 420, height: 420 }} />
      <Trace source={TRACE_BLUE} size={120} style={{ top: -16, left: -28, opacity: 0.7 }} />
      <Trace source={TRACE_PURPLE} size={120} style={{ bottom: -16, right: -28, opacity: 0.7 }} />
    </View>
  );
}
