import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card, CardTitle, Eyebrow, Footnote, Icon, IconBadge, ListRow, Muted, Screen, SheetModal, Toggle, s } from '@/components/engram';
import { C } from '@/constants/engram';

const AUTO_LOCK = ['1 min', '5 min', '15 min'] as const;

export default function SecurityPrivacyScreen() {
  const [appLock, setAppLock] = useState(true);
  const [autoLock, setAutoLock] = useState<string>('1 min');
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <Screen title="Security & Privacy" subtitle="Keep your memories safe.">
      <Card tone="info" style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 22 }}>
        <IconBadge name="shieldCheck" size={56} bg="#0F2A40" />
        <View style={{ flex: 1 }}>
          <CardTitle style={{ fontSize: 20 }}>Your account is protected</CardTitle>
          <Muted style={{ fontSize: 15 }}>Review your security settings anytime.</Muted>
        </View>
      </Card>

      <Eyebrow style={{ marginTop: 16 }}>App security</Eyebrow>
      {/* TODO: persist these settings and enforce the PIN lock */}
      <Card style={{ paddingVertical: 8, paddingBottom: 40 }}>
        <ListRow icon="lock" title="App Lock" subtitle="Require your PIN to open ENGRAM" right={<Toggle value={appLock} onChange={setAppLock} />} divider />
        <ListRow
          icon="list"
          title="Auto-lock"
          subtitle={`Lock after ${autoLock.replace('min', 'minute')}${autoLock === '1 min' ? '' : 's'} of inactivity`}
          onPress={() => setPickerOpen(true)}
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Text style={{ color: C.cyan, fontSize: 15 }}>{autoLock}</Text>
              <Icon name="chevronDown" size={16} color={C.cyan} />
            </View>
          }
        />
      </Card>

      <Eyebrow style={{ marginTop: 16 }}>Privacy &amp; data</Eyebrow>
      <Card style={{ paddingVertical: 8 }}>
        <ListRow
          icon="shield"
          title="Secure Storage"
          subtitle="Your saved memories stay private"
          right={<Text style={{ color: C.green, fontSize: 15 }}>Protected</Text>}
          divider
        />
        <ListRow icon="memory" title="AI Memory Access" subtitle="Manage what ENGRAM can reference" onPress={() => undefined} divider />
        <ListRow icon="doc" title="Privacy Policy" subtitle="Learn how your information is handled" onPress={() => undefined} />
      </Card>
      <Card style={{ paddingVertical: 8 }}>
        <ListRow icon="download" title="Your Data" subtitle="Request a copy or manage your data" onPress={() => undefined} />
      </Card>

      <Footnote>Your memories belong to you.</Footnote>

      <SheetModal visible={pickerOpen} onClose={() => setPickerOpen(false)}>
        <Text style={s.cardTitle}>Auto-lock</Text>
        {AUTO_LOCK.map((o) => (
          <Pressable
            key={o}
            onPress={() => {
              setAutoLock(o);
              setPickerOpen(false);
            }}
            style={[s.listRow, s.divider]}>
            <Text style={[s.rowTitle, { flex: 1 }]}>{o}</Text>
            {o === autoLock ? <Icon name="check" size={20} color={C.cyan} /> : null}
          </Pressable>
        ))}
      </SheetModal>
    </Screen>
  );
}
