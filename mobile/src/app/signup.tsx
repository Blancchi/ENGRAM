import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AuthButton, AuthInput, AuthScreen } from '@/components/engram';
import { C } from '@/constants/engram';

export default function SignupScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  return (
    <AuthScreen>
      <AuthInput placeholder="Name" value={name} onChangeText={setName} />
      <AuthInput placeholder="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <AuthInput placeholder="Username" value={username} onChangeText={setUsername} autoCapitalize="none" />
      <AuthInput placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry />
      <View style={{ height: 24 }} />
      {/* Next step: "What is ENGRAM?" acknowledgment, then the account is created. */}
      <AuthButton label="Create Account" onPress={() => router.push('/welcome')} />
      <View style={styles.footer}>
        <Text style={styles.prompt}>Already have account?</Text>
        <Pressable onPress={() => router.replace('/login')}>
          <Text style={styles.cta}>Login</Text>
        </Pressable>
      </View>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  footer: { alignItems: 'center', gap: 2, marginTop: 14 },
  prompt: { color: '#5F6A85', fontWeight: '800', fontSize: 15 },
  cta: { color: C.linkBlue, fontWeight: '900', fontSize: 19 },
});
