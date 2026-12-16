import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { Body, Button, Card, ErrorCard, Eyebrow, InfoRow, Muted, Notice, Screen, s } from '@/components/engram';
import { C } from '@/constants/engram';
import { useApiRequest } from '@/hooks/use-api';
import {
  formatTimestamp,
  getEntry,
  getLightFixSuggestion,
  parseDiff,
  writingModeLabel,
  type LightFixSuggestion,
} from '@/services/api';

function SuggestionView({ suggestion }: { suggestion: LightFixSuggestion }) {
  if (!suggestion.has_changes) {
    return <Muted>No corrections suggested. Your entry already looks good.</Muted>;
  }
  return (
    <View style={{ gap: 14 }}>
      <Text style={[s.label, { marginBottom: 0 }]}>Changes</Text>
      <Text style={{ color: C.textMuted, fontSize: 15, lineHeight: 24 }}>
        {parseDiff(suggestion.diff).map((part, i) =>
          part.op === 'equal' ? (
            part.text
          ) : (
            <Text
              key={i}
              style={
                part.op === 'delete'
                  ? { color: C.dangerSoft, textDecorationLine: 'line-through' }
                  : { color: C.green, fontWeight: '700' }
              }>
              {part.text}
            </Text>
          ),
        )}
      </Text>
      <Text style={[s.label, { marginBottom: 0 }]}>Suggested text</Text>
      <Body style={{ color: C.textSoft }}>{suggestion.corrected}</Body>
    </View>
  );
}

export default function EntryDetailsScreen() {
  const params = useLocalSearchParams<{ seq?: string; saved?: string }>();
  const seq = Number(params.seq);
  const hasSeq = Number.isInteger(seq) && seq >= 1;

  const { state: entryState, run: loadEntry } = useApiRequest(() => getEntry(seq));
  const { state: suggestionState, run: loadSuggestion } = useApiRequest(
    async () => ({ seq, suggestion: await getLightFixSuggestion(seq) }),
  );

  useEffect(() => {
    if (hasSeq) void loadEntry();
  }, [hasSeq, seq, loadEntry]);

  const entry = entryState.status === 'success' && entryState.data.append_seq === seq ? entryState.data : undefined;
  const isLightFix = entry?.writing_mode === 'light_fix';

  useEffect(() => {
    if (entry && isLightFix) void loadSuggestion();
  }, [entry, isLightFix, loadSuggestion]);

  const back = { label: 'Back to Diary Timeline', href: '/diary-timeline' as const };

  if (!hasSeq) {
    return (
      <Screen title="Entry Details" subtitle="A memory you chose to keep." back={back}>
        <Notice icon="doc" tone="info" title="No entry selected">
          Choose an entry from the Diary Timeline to see its details.
        </Notice>
        <Button label="Open Diary Timeline" href="/diary-timeline" />
      </Screen>
    );
  }

  return (
    <Screen title="Entry Details" subtitle="A memory you chose to keep." back={back}>
      {/* `saved` holds the seq that was just saved, so a stale param never shows this on another entry. */}
      {entry && params.saved === String(entry.append_seq) ? (
        <Notice icon="shieldCheck" tone="info" title="Entry saved">
          Your original entry was saved exactly as written.
        </Notice>
      ) : null}

      {entryState.status === 'error' ? (
        <>
          <ErrorCard title="Unable to load entry" message={entryState.error} />
          <Button label="Try Again" icon="refresh" onPress={() => void loadEntry()} />
        </>
      ) : !entry ? (
        <View style={{ paddingVertical: 40, alignItems: 'center', gap: 12 }}>
          <ActivityIndicator size="large" color={C.cyan} />
          <Muted>Loading entry…</Muted>
        </View>
      ) : (
        <>
          <Eyebrow style={{ marginTop: 16 }}>{`${writingModeLabel(entry.writing_mode)} · ${formatTimestamp(entry.created_at)}`}</Eyebrow>
          <Text style={[s.title, { fontSize: 28, marginTop: -4 }]}>{entry.title}</Text>

          <Card style={{ padding: 24, gap: 18 }}>
            {/* The original text, exactly as stored (never replaced by suggestions). */}
            <Body style={{ color: C.textMuted }}>{entry.content}</Body>
            <Text style={{ color: C.cyan }}>Original entry</Text>
          </Card>

          <View style={[s.card, { paddingVertical: 4 }]}>
            <InfoRow label="Writing mode" value={writingModeLabel(entry.writing_mode)} />
            <InfoRow label="Written" value={formatTimestamp(entry.created_at)} />
            <InfoRow label="Saved" value={formatTimestamp(entry.appended_at)} />
            <InfoRow label="Entry #" value={String(entry.append_seq)} />
            <InfoRow label="Chain hash" value={`${entry.entry_hash.slice(0, 12)}…`} divider={false} />
          </View>

          {isLightFix ? (
            <Card style={{ padding: 20, gap: 14 }}>
              <Text style={[s.cardTitle, { fontSize: 18 }]}>Light Fix suggestions</Text>
              <Muted>Suggestions only. They are not saved and do not change your original entry.</Muted>
              {suggestionState.status === 'success' && suggestionState.data.seq === seq ? (
                <SuggestionView suggestion={suggestionState.data.suggestion} />
              ) : suggestionState.status === 'error' ? (
                <>
                  <ErrorCard title="Unable to load suggestions" message={suggestionState.error} />
                  <Button label="Try Again" variant="secondary" size="md" onPress={() => void loadSuggestion()} />
                </>
              ) : (
                <ActivityIndicator color={C.cyan} />
              )}
            </Card>
          ) : null}

          {entry.writing_mode === 'review' ? (
            <Notice icon="list" tone="info" title="Review mode">
              This entry is marked for review. Review suggestions are not available yet.
            </Notice>
          ) : null}

          <Notice icon="shield" tone="info" title="Original preserved">
            AI-assisted edits never overwrite your words.
          </Notice>
        </>
      )}
    </Screen>
  );
}
