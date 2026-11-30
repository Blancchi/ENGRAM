import { Pressable, View } from 'react-native';

import { Button, Card, CardTitle, go, Icon, IconBadge, ListCard, Muted, Row, Screen, SectionHeader } from '@/components/engram';
import { C } from '@/constants/engram';

export default function HomeScreen() {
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
      {/* TODO: show the newest note from the backend */}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View style={{ width: 44, height: 56, borderRadius: 8, backgroundColor: '#1A2A52', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="list" size={26} color={C.cyan} />
        </View>
        <View style={{ flex: 1 }}>
          <CardTitle style={{ fontSize: 16 }}>Ideas to remember</CardTitle>
          <Muted>Your latest saved note</Muted>
        </View>
        <Muted>Today</Muted>
      </Card>

      <SectionHeader action={{ label: 'View all' }}>Tasks</SectionHeader>
      <Card style={{ paddingBottom: 12 }}>
        <Row gap={18} style={{ alignItems: 'center' }}>
          <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: C.cyan }} />
          <View style={{ flex: 1 }}>
            <CardTitle style={{ fontSize: 16 }}>Review today&apos;s plans</CardTitle>
            <Muted>Stay on track with your daily goals.</Muted>
          </View>
        </Row>
        <View style={{ height: 1, backgroundColor: C.cardBorder, marginTop: 10 }} />
        <Muted style={{ color: C.cyan, fontSize: 13 }}>Your tasks at a glance</Muted>
      </Card>
    </Screen>
  );
}
