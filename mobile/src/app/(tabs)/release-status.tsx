import { Text, View } from 'react-native';

import { Card, CardTitle, Eyebrow, Icon, Muted, Screen } from '@/components/engram';
import { C } from '@/constants/engram';

type ReleaseCheck = { title: string; detail: string; satisfied: boolean };

// TODO: load release status from the backend. Release requires verified triggers;
// a missed check-in alone never satisfies a condition.
const CHECKS: ReleaseCheck[] = [
  { title: 'Owner-defined conditions', detail: 'Awaiting verification', satisfied: false },
  { title: 'Beneficiary permissions', detail: 'No access until release', satisfied: false },
  { title: 'Policy review', detail: 'Owner policies remain in effect', satisfied: false },
  { title: 'Vault protection', detail: 'Private content stays locked', satisfied: false },
];

export default function ReleaseStatusScreen() {
  return (
    <Screen title="Legacy Release Status" subtitle="See whether your release conditions are satisfied.">
      <Card style={{ gap: 4, paddingVertical: 22 }}>
        <Eyebrow>Release status</Eyebrow>
        <Text style={{ color: C.amber, fontSize: 24, fontWeight: '700' }}>Pending verification</Text>
        <Muted>Your memories remain protected.</Muted>
      </Card>

      <Eyebrow style={{ marginTop: 16 }}>Release checks</Eyebrow>
      {CHECKS.map((c) => (
        <Card key={c.title} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 22 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <CardTitle>{c.title}</CardTitle>
            <Muted style={{ fontSize: 15 }}>{c.detail}</Muted>
          </View>
          {c.satisfied ? (
            <Icon name="checkCircle" size={36} color={C.green} />
          ) : (
            <View style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: '#7C93D6' }} />
          )}
        </Card>
      ))}

      <Card tone="danger" style={{ paddingVertical: 22 }}>
        <CardTitle>Important protection</CardTitle>
        <Muted style={{ fontSize: 15, lineHeight: 24 }}>
          A reminder or missed check-in alone never activates release or grants beneficiary access.
        </Muted>
      </Card>
    </Screen>
  );
}
