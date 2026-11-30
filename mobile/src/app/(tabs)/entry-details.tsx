import { Text } from 'react-native';

import { Body, Card, Eyebrow, Notice, Screen, s } from '@/components/engram';
import { C } from '@/constants/engram';

export default function EntryDetailsScreen() {
  // TODO: load the entry by id from the backend (original text, never overwritten).
  return (
    <Screen
      title="Entry Details"
      subtitle="A memory you chose to keep."
      back={{ label: 'Back to Diary Timeline', href: '/diary-timeline' }}>
      <Eyebrow style={{ marginTop: 16 }}>Personal · November 22, 2026</Eyebrow>
      <Text style={[s.title, { fontSize: 28, marginTop: -4 }]}>A quiet Sunday{'\n'}afternoon</Text>

      <Card style={{ padding: 24, gap: 18 }}>
        <Body style={{ color: C.textMuted }}>
          Today I spent the afternoon remembering the little moments that made this week meaningful.
        </Body>
        <Body style={{ color: C.textMuted }}>
          It reminded me that ordinary days can become special when we take the time to notice them.
        </Body>
        <Text style={{ color: C.cyan, marginTop: 24, marginBottom: 24 }}>Original entry</Text>
      </Card>

      <Notice icon="shield" tone="info" title="Original preserved">
        AI-assisted edits never overwrite your words.
      </Notice>
    </Screen>
  );
}
