import { Text, View } from 'react-native';

import { Button, Card, CardTitle, Eyebrow, Muted, Screen } from '@/components/engram';
import { C } from '@/constants/engram';

type Scope = { title: string; detail: string; status: 'pending' | 'denied' };

// Fictional sample beneficiary/policy until the backend policy endpoints exist.
const SCOPES: Scope[] = [
  { title: 'Family memories', detail: 'Summary only • May 1, 2040 or later', status: 'pending' },
  { title: 'Letter to my daughter', detail: 'Original text • May 1, 2040 or later', status: 'pending' },
  { title: 'Business memories', detail: 'Explicitly denied • No content is revealed', status: 'denied' },
];

export default function BeneficiaryAccessScreen() {
  return (
    <Screen title="Beneficiary Access" subtitle="Review permissions before sharing any memory.">
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 20, paddingVertical: 24 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 22, width: 40, textAlign: 'center' }}>M</Text>
        <View style={{ flex: 1, gap: 6 }}>
          <CardTitle style={{ fontSize: 21 }}>Maria S.</CardTitle>
          <Muted style={{ fontSize: 15 }}>Daughter • Invited beneficiary</Muted>
        </View>
      </Card>

      <Card style={{ gap: 4 }}>
        <Eyebrow>Access status</Eyebrow>
        <Text style={{ color: C.amber, fontSize: 20, fontWeight: '700' }}>Waiting for release</Text>
      </Card>

      <Eyebrow style={{ marginTop: 16 }}>Authorized scopes</Eyebrow>
      {SCOPES.map((sc) => (
        <Card key={sc.title} tone={sc.status === 'denied' ? 'danger' : 'cyan'} style={{ gap: 10, paddingVertical: 22 }}>
          <CardTitle style={{ fontSize: 21 }}>{sc.title}</CardTitle>
          <Muted style={[{ fontSize: 15 }, sc.status === 'denied' && { color: '#F27BA8' }]}>{sc.detail}</Muted>
          {sc.status === 'pending' ? (
            <Text style={{ color: C.cyan, fontWeight: '800', marginTop: 10 }}>NOT YET RELEASED</Text>
          ) : null}
        </Card>
      ))}

      <Button label="Review access policy" href="/access-rule" style={{ marginTop: 16 }} />
    </Screen>
  );
}
