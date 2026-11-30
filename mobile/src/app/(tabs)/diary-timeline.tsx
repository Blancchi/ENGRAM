import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button, ChipGroup, ErrorCard, Footnote, Icon, MemoryCard, Muted, Screen } from '@/components/engram';

const FILTERS = ['All', 'Personal', 'Family', 'Reflections'] as const;

// Fictional sample entries until the backend list endpoint exists.
const ENTRIES = [
  {
    id: 1,
    title: 'A quiet Sunday afternoon',
    date: 'Nov 22, 2026   7:01 PM',
    category: 'Personal',
    preview: 'Spent the afternoon remembering the little moments that made this week meaningful.',
  },
  {
    id: 2,
    title: 'My favorite family tradition',
    date: 'Nov 18, 2026   8:59 PM',
    category: 'Family',
    preview: 'A small tradition that reminds me why being together matters.',
  },
  {
    id: 3,
    title: 'A lesson from today',
    date: 'Nov 12, 2026   12:36 AM',
    category: 'Reflections',
    preview: 'Some difficult moments can still become lessons worth passing on.',
  },
];

export default function DiaryTimelineScreen() {
  // `?state=error` previews the load-failure state until the backend is connected.
  const params = useLocalSearchParams<{ state?: string }>();
  const [failed, setFailed] = useState(params.state === 'error');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('All');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ENTRIES.filter(
      (e) =>
        (filter === 'All' || e.category === filter) &&
        (!q || `${e.title} ${e.preview} ${e.date}`.toLowerCase().includes(q)),
    );
  }, [query, filter]);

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
          <ErrorCard centered title="Unable to load entries" message={'Your entries could not be retrieved.\n\n\nPlease try again.'} />
          {/* TODO: re-fetch entries from the backend */}
          <Button label="Try Again" icon="refresh" onPress={() => setFailed(false)} style={{ marginHorizontal: 40, marginTop: 20 }} />
        </>
      ) : (
        <>
          {visible.map((e, i) => (
            <MemoryCard
              key={e.id}
              highlight={i === 0}
              title={e.title}
              meta={`${e.date} • ${e.category}`}
              preview={e.preview}
              href="/entry-details"
            />
          ))}
          {visible.length === 0 ? <Muted style={{ textAlign: 'center' }}>No memories match your search.</Muted> : null}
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
