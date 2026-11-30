import { Pressable, Text, View } from 'react-native';

import { Avatar, Card, go, InfoRow, Pill, Screen, s } from '@/components/engram';
import { C } from '@/constants/engram';
import { DEMO_USER } from '@/constants/demo';

export default function ProfileScreen() {
  return (
    <Screen title="Profile" subtitle="Customize your experience." showProfile={false}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 20, paddingVertical: 24 }}>
        <Avatar size={78} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={[s.cardTitle, { fontSize: 18 }]}>{DEMO_USER.name}</Text>
          <Text style={s.muted}>{DEMO_USER.email}</Text>
        </View>
        <Pressable
          onPress={() => go('/edit-profile')}
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            borderWidth: 1.5,
            borderColor: '#1F8AD0',
            backgroundColor: '#0E2F4D',
            borderRadius: 999,
            paddingVertical: 6,
            paddingHorizontal: 12,
          }}>
          <Text style={{ color: C.cyan, fontWeight: '700', fontSize: 13 }}>Edit Profile</Text>
        </Pressable>
      </Card>

      <Text style={[s.sectionTitle, { fontSize: 18, marginTop: 12 }]}>Account Information</Text>
      <Card style={{ paddingVertical: 4 }}>
        <InfoRow icon="mail" label="Email Address" value="Verified" />
        <InfoRow icon="clock" label="Member Since" value={DEMO_USER.memberSince} />
        <InfoRow icon="check" label="Account Status" divider={false} right={<Pill label="Active" />} />
      </Card>
    </Screen>
  );
}
