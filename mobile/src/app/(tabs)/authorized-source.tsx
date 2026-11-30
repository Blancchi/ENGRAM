import { Text } from 'react-native';

import { Body, Card, Eyebrow, Footnote, InfoRow, Muted, Pill, Screen, s } from '@/components/engram';
import { C } from '@/constants/engram';

export default function AuthorizedSourceScreen() {
  // TODO: load the entry by id; the backend returns only content the access rules allow.
  return (
    <Screen
      title="Authorized Source"
      subtitle="View the diary entry used for an AI answer."
      showProfile={false}
      back={{ label: 'Back to AI Chat', href: '/chat' }}>
      <Eyebrow style={{ marginTop: 16 }}>Authorized source</Eyebrow>
      <Text style={[s.title, { fontSize: 28, marginTop: -4 }]}>My favorite family{'\n'}tradition</Text>
      <Muted>November 18, 2026 · Family</Muted>

      <Card style={{ padding: 24, gap: 16 }}>
        <Body>Today I wrote about an old tradition and why I want my family to remember it.</Body>
        <Body>It is one of those simple moments that helps us feel connected, even as life gets busy.</Body>
        <Pill tone="cyan" label="Original diary entry" />
      </Card>

      <Eyebrow style={{ marginTop: 24 }}>Access information</Eyebrow>
      <Card style={{ paddingVertical: 4 }}>
        <InfoRow label="Source type" value="Diary entry" valueStyle={{ color: '#FFFFFF' }} />
        <InfoRow label="Permission" value="Summary access" valueStyle={{ color: '#FFFFFF' }} />
        <InfoRow label="Access status" value="Authorized" valueStyle={{ color: C.green }} divider={false} />
      </Card>
      <Footnote>Only content allowed by the owner&apos;s access rules is shown.</Footnote>
    </Screen>
  );
}
