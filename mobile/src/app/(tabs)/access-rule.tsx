import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { Button, ChipGroup, Notice, Screen, TextBox, s } from '@/components/engram';
import { C } from '@/constants/engram';

const LEVELS = ['Existence', 'Summary', 'Full content'] as const;

export default function AccessRuleScreen() {
  const [beneficiary, setBeneficiary] = useState('Maria S. • Daughter');
  const [scope, setScope] = useState('Tagged: Family');
  const [level, setLevel] = useState<string>('Summary');
  const [release, setRelease] = useState('On or after May 1, 2040');

  return (
    <Screen title="New Access Rule" subtitle="Set exactly what a beneficiary may access.">
      <TextBox label="Beneficiary" placeholder="Choose a beneficiary" value={beneficiary} onChangeText={setBeneficiary} />
      <TextBox label="Entry scope" placeholder="e.g. Tagged: Family" value={scope} onChangeText={setScope} />
      <Text style={[s.label, { marginTop: 12 }]}>Permission level</Text>
      <ChipGroup options={LEVELS} value={level} onChange={setLevel} equal />
      <TextBox label="Release condition" placeholder="e.g. On or after May 1, 2040" value={release} onChangeText={setRelease} />

      <Notice icon="bookmark" title="Deny by default">
        Unknown or conflicting rules never grant access.
      </Notice>
      <Notice title="Deny rules take priority">Access starts only after verified release.</Notice>

      {/* TODO: build the APL rule from these fields, validate it, and save it through the backend */}
      <Button label="Save access rule" onPress={() => router.back()} style={{ marginTop: 24 }} />
      <Pressable onPress={() => router.back()} style={{ alignItems: 'center', paddingVertical: 6 }}>
        <Text style={{ color: C.textMuted, fontSize: 17 }}>Cancel</Text>
      </Pressable>
    </Screen>
  );
}
