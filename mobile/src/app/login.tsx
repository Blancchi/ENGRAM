import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthButton, AuthInput, AuthScreen } from '@/components/engram';
import { C } from '@/constants/engram';

function GoogleMark() {
  return (
    <View style={styles.gWrap}>
      <Image source={require('@/assets/images/google-g.png')} style={styles.g} contentFit="contain" />
    </View>
  );
}

export default function LoginScreen() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  return (
    <AuthScreen>
      <AuthInput placeholder="Username" value={username} onChangeText={setUsername} autoCapitalize="none" />
      <AuthInput placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry />
      <View style={{ height: 8 }} />
      {/* TODO: call the backend login endpoint, store the session token */}
      {/* After a successful log in the user acknowledges the Letter of Wishes disclaimer, then reaches Home. */}
      <AuthButton label="Log in" onPress={() => router.replace('/disclaimer')} />
      <View style={{ height: 8 }} />
      {/* TODO: Google sign-in */}
      <AuthButton label="Continue with Google" variant="outline" right={<GoogleMark />} />
      <View style={styles.footer}>
        <Text style={styles.prompt}>Don&apos;t have account?</Text>
        <Pressable onPress={() => router.push('/signup')}>
          <Text style={styles.cta}>Sign up</Text>
        </Pressable>
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  footer: { alignItems: 'center', gap: 2, marginTop: 14 },
  prompt: { color: '#5F6A85', fontWeight: '800', fontSize: 15 },
  cta: { color: C.linkBlue, fontWeight: '900', fontSize: 19 },
  gWrap: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  g: { width: 18, height: 18 },
});
