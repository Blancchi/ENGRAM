import { Pressable, View } from 'react-native';

import { Button, Card, CardTitle, go, Icon, IconBadge, ListCard, Muted, Row, Screen, SectionHeader } from '@/components/engram';
import { C } from '@/constants/engram';
import { useLatestEntries } from '@/hooks/use-api';
import { formatTimestamp } from '@/services/api';

export default function HomeScreen() {
  const { state, latest } = useLatestEntries(1);
  const newest = latest[0];

  return (
    <Screen title="Welcome back!" subtitle="Your memories, thoughts, and plans in one place.">
      <Card highlight style={{ flexDirection: 'row', gap: 16, paddingVertical: 24 }}>
        <IconBadge name="doc" size={56} />
        <View style={{ flex: 1, gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <CardTitle style={{ fontSize: 21 }}>My Diary</CardTitle>
            <Pressable onPress={() => go('/diary-timeline')}>
              <Muted style={{ color: C.cyan }}>View all</Muted>
            </Pressable>
          </Row>
          <Muted>Your story, protected through time.</Muted>
          <Button label="+ Write a new memory" size="md" href="/diary-editor" style={{ alignSelf: 'flex-start', marginTop: 10 }} />
        </View>
      </Card>

      <SectionHeader action={{ label: 'See all', href: '/chat' }}>Recent Conversation</SectionHeader>
      <ListCard
        icon="chat"
        title="Talk with ENGRAM"
        subtitle="Continue exploring your saved memories."
        link="Open AI Assistant"
        href="/chat"
      />

      <SectionHeader action={{ label: 'See all', href: '/diary-timeline' }}>Latest Notes</SectionHeader>
      <Card
        onPress={newest ? () => go({ pathname: '/entry-details', params: { seq: String(newest.append_seq) } }) : undefined}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View style={{ width: 44, height: 56, borderRadius: 8, backgroundColor: '#1A2A52', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="list" size={26} color={C.cyan} />
        </View>
        <View style={{ flex: 1 }}>
          <CardTitle style={{ fontSize: 16 }}>
            {newest ? newest.title : state.status === 'success' ? 'No notes yet' : 'Your latest note'}
          </CardTitle>
          <Muted>
            {newest
              ? formatTimestamp(newest.created_at)
              : state.status === 'error'
                ? 'Appears here once you are connected'
                : state.status === 'success'
                  ? 'Write your first memory'
                  : 'Loading…'}
          </Muted>
        </View>
        {newest ? <Icon name="chevronRight" size={22} color={C.textMuted} /> : null}
      </Card>
    </Screen>
  );
}
