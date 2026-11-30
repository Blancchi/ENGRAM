import { Text, View } from 'react-native';

import { Card, CardTitle, Eyebrow, Icon, Muted, Screen } from '@/components/engram';
import { C } from '@/constants/engram';

type Check = { title: string; detail: string; passed: boolean };

// TODO: replace with the result of the backend APL parser/validator for the current policy.
const CHECKS: Check[] = [
  { title: 'Syntax structure', detail: 'No syntax issues detected', passed: true },
  { title: 'Rule completeness', detail: 'Beneficiary and scope are defined', passed: true },
  { title: 'Permission conflicts', detail: 'Deny rules take precedence', passed: true },
  { title: 'Release condition', detail: 'A release condition is specified', passed: true },
];

export default function AplValidationScreen() {
  return (
    <Screen title="APL Validation" subtitle="Review policy rules for errors and conflicts.">
      <Card style={{ paddingVertical: 24 }}>
        <CardTitle style={{ fontSize: 20 }}>Policy validation</CardTitle>
        <Muted style={{ fontSize: 15 }}>Check your APL rules before saving.</Muted>
      </Card>

      <Card style={{ gap: 4 }}>
        <Eyebrow>Validation result</Eyebrow>
        <Text style={{ color: C.amber, fontSize: 20, fontWeight: '700' }}>Ready to review</Text>
      </Card>

      <Eyebrow style={{ marginTop: 16 }}>Checks</Eyebrow>
      {CHECKS.map((c) => (
        <Card key={c.title} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 20 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <CardTitle>{c.title}</CardTitle>
            <Muted>{c.detail}</Muted>
          </View>
          <Icon name={c.passed ? 'checkCircle' : 'alert'} size={34} color={c.passed ? C.green : C.danger} />
        </Card>
      ))}

      <Card>
        <CardTitle style={{ fontSize: 16 }}>Validation does not grant access.</CardTitle>
        <Muted>Backend authorization remains required.</Muted>
      </Card>
    </Screen>
  );
}
