import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Avatar, Button, Card, CardTitle, Footnote, Gradient, Icon, Muted, Pill, Row, Screen, TextBox } from '@/components/engram';
import { C } from '@/constants/engram';
import { DEMO_USER } from '@/constants/demo';

export default function EditProfileScreen() {
  const [fullName, setFullName] = useState<string>(DEMO_USER.name);

  return (
    <Screen title="Edit Profile" subtitle="Update your profile information." showProfile={false}>
      <Card style={{ alignItems: 'center', gap: 12 }}>
        <CardTitle style={{ alignSelf: 'flex-start', fontSize: 17 }}>Profile Picture</CardTitle>
        <View>
          <Avatar size={96} />
          <Gradient
            style={{
              position: 'absolute',
              right: -6,
              bottom: -2,
              width: 34,
              height: 34,
              borderRadius: 17,
              borderWidth: 3,
              borderColor: '#000000',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name="plus" size={20} color="#FFFFFF" />
          </Gradient>
        </View>
        <Muted>Choose a photo that represents you</Muted>
        {/* TODO: pick an image (expo-image-picker) and upload it */}
        <Pressable
          style={{
            borderWidth: 1.5,
            borderColor: '#244A7A',
            backgroundColor: '#11234A',
            borderRadius: 999,
            paddingVertical: 8,
            paddingHorizontal: 26,
          }}>
          <Text style={{ color: C.cyan, fontWeight: '700' }}>Change profile picture</Text>
        </Pressable>
      </Card>

      <TextBox
        label="Full name"
        placeholder="Enter full name"
        value={fullName}
        onChangeText={setFullName}
        right={<Icon name="edit" size={18} color={C.textMuted} />}
      />
      <View style={{ gap: 8 }}>
        <TextBox label="Email address" value={DEMO_USER.email} editable={false} right={<Pill label="Verified" />} />
        <Muted style={{ fontSize: 13 }}>Your email address cannot be changed here.</Muted>
      </View>

      <Row gap={14} style={{ marginTop: 24 }}>
        <Button label="Cancel" variant="secondary" onPress={() => router.back()} style={{ flex: 1 }} />
        {/* TODO: PATCH the profile on the backend */}
        <Button label="Save Changes" onPress={() => router.back()} style={{ flex: 1 }} />
      </Row>
      <Footnote>Your profile details are kept private.</Footnote>
    </Screen>
  );
}
