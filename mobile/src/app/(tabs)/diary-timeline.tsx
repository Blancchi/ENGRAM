import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { Button, ChipGroup, ErrorCard, Footnote, Icon, MemoryCard, Muted, Screen } from '@/components/engram';
import { C } from '@/constants/engram';
import { useApiRequest } from '@/hooks/use-api';
import { entryPreview, formatTimestamp, listEntries, WRITING_MODES, writingModeLabel } from '@/services/api';

// The backend has no categories yet, so the chips filter by writing mode.
const FILTERS = ['All', ...WRITING_MODES.map((m) => m.label)] as const;

export default function DiaryTimelineScreen() {
  // `?state=error` still previews the load-failure state for design review.
  const params = useLocalSearchParams<{ state?: string }>();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('All');
  const { state, run } = useApiRequest(listEntries);

  // Tab screens stay mounted: reload whenever the timeline is shown (e.g. after saving).
  useFocusEffect(
    useCallback(() => {
      void run();
    }, [run]),
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Newest first (the backend returns chain order, oldest first).
    return [...(state.data ?? [])]
      .reverse()
      .filter(
        (e) =>
          (filter === 'All' || writingModeLabel(e.writing_mode) === filter) &&
          (!q || `${e.title} ${e.content} ${formatTimestamp(e.created_at)}`.toLowerCase().includes(q)),
      );
  }, [state.data, query, filter]);

  const failed = state.status === 'error' || params.state === 'error';
  // 'idle' = focus effect has not started the first load yet; don't flash "No entries yet".
  const loadingFirst = (state.status === 'idle' || state.status === 'loading') && !state.data;
  const total = state.data?.length ?? 0;

  return (
    <Screen title="Diary Timeline" subtitle="Browse and revisit your saved memories.">
      <View style={styles.search}>
        <Icon name="search" size={22} color="#6B7494" />
        <TextInput
          placeholder="Search memories and dates..."
          placeholderTextColor="#6B7494"
          value={query}
          onChangeText={setQuery}
          style={styles.searchInput}
        />
      </View>
      <ChipGroup options={FILTERS} value={filter} onChange={setFilter} equal />

      <View style={{ height: 16 }} />

      {failed ? (
        <>
          <ErrorCard
            centered
            title="Unable to load entries"
            message={state.status === 'error' ? state.error : 'Your entries could not be retrieved.\n\nPlease try again.'}
          />
          <Button label="Try Again" icon="refresh" onPress={() => void run()} style={{ marginHorizontal: 40, marginTop: 20 }} />
        </>
      ) : loadingFirst ? (
        <View style={{ paddingVertical: 40, alignItems: 'center', gap: 12 }}>
          <ActivityIndicator size="large" color={C.cyan} />
          <Muted>Loading your entries…</Muted>
        </View>
      ) : (
        <>
          {visible.map((e, i) => (
            <MemoryCard
              key={e.append_seq}
              highlight={i === 0}
              title={e.title}
              meta={`${formatTimestamp(e.created_at)} • ${writingModeLabel(e.writing_mode)}`}
              preview={entryPreview(e.content)}
              href={{ pathname: '/entry-details', params: { seq: String(e.append_seq) } }}
            />
          ))}
          {total === 0 ? (
            <>
              <Muted style={{ textAlign: 'center' }}>No entries yet. Write your first (fictional) memory.</Muted>
              <Button label="Write an entry" variant="secondary" size="md" href="/diary-editor" />
            </>
          ) : visible.length === 0 ? (
            <Muted style={{ textAlign: 'center' }}>No memories match your search.</Muted>
          ) : null}
          <Footnote>Your memories, organized in one place.</Footnote>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    marginTop: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#EEF2FB',
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 52,
  },
  searchInput: { flex: 1, fontSize: 15, color: '#111111', paddingVertical: 12 },
});
