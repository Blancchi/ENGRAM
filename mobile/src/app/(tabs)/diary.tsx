import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Card,
  Eyebrow,
  Footnote,
  go,
  Gradient,
  Icon,
  IconBadge,
  ListCard,
  MemoryCard,
  Muted,
  Row,
  Screen,
  SectionHeader,
  type IconName,
} from '@/components/engram';
import { C } from '@/constants/engram';
import { useLatestEntries } from '@/hooks/use-api';
import { entryPreview, formatTimestamp, writingModeLabel } from '@/services/api';
import type { Href } from 'expo-router';

function Tile({ icon, color, title, subtitle, href }: { icon: IconName; color: string; title: string; subtitle: string; href: Href }) {
  return (
    <Card onPress={() => go(href)} style={{ flex: 1, gap: 14 }}>
      <Row gap={10} style={{ alignItems: 'center' }}>
        <IconBadge name={icon} square size={42} color={color} bg="#16264D" />
        <Text style={styles.tileTitle} numberOfLines={2}>
          {title}
        </Text>
        <Icon name="chevronRight" size={20} color={C.textSoft} />
      </Row>
      <Muted>{subtitle}</Muted>
    </Card>
  );
}

export default function DiaryScreen() {
  const { state, latest } = useLatestEntries(2);
  const newest = latest[0];

  return (
    <Screen title="Diary" subtitle="Your stories, thoughts, and memories.">
      <Pressable onPress={() => go('/diary-editor')} style={({ pressed }) => pressed && { opacity: 0.8 }}>
        <Gradient style={styles.writeBtn}>
          <View style={styles.plus}>
            <Icon name="plus" size={24} color="#FFFFFF" />
          </View>
          <Text style={styles.writeText}>Write a diary or letter</Text>
          <Icon name="chevronRight" size={26} color="#FFFFFF" />
        </Gradient>
      </Pressable>

      <Eyebrow style={{ marginTop: 8 }}>Your diary</Eyebrow>
      <Row gap={14}>
        <Tile icon="doc" color={C.cyan} title="Diary Timeline" subtitle="Browse all memories" href="/diary-timeline" />
        <Tile
          icon="copy"
          color={C.violet}
          title="Entry Details"
          subtitle={newest ? 'Open your latest entry' : 'Review a saved entry'}
          href={newest ? { pathname: '/entry-details', params: { seq: String(newest.append_seq) } } : '/entry-details'}
        />
      </Row>

      <SectionHeader action={{ label: 'View all', href: '/diary-timeline' }}>Recent memories</SectionHeader>
      {latest.map((e, i) => (
        <MemoryCard
          key={e.append_seq}
          highlight={i === 0}
          title={e.title}
          meta={`${formatTimestamp(e.created_at)} • ${writingModeLabel(e.writing_mode)}`}
          preview={entryPreview(e.content)}
          href={{ pathname: '/entry-details', params: { seq: String(e.append_seq) } }}
        />
      ))}
      {latest.length === 0 ? (
        <Muted style={{ textAlign: 'center' }}>
          {state.status === 'error'
            ? 'Your recent memories will appear here once you are connected.'
            : state.status === 'success'
              ? 'No memories yet. Write your first one above.'
              : 'Loading your recent memories…'}
        </Muted>
      ) : null}

      <ListCard
        icon="edit"
        iconColor={C.violet}
        title="Writing Modes"
        subtitle="Choose how ENGRAM helps with your writing"
        link="Verbatim · Light Fix · Review"
        href="/writing-modes"
      />

      <Footnote>Your original words are always preserved.</Footnote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  writeBtn: { flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: 18, paddingVertical: 22, paddingHorizontal: 18 },
  plus: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  writeText: { flex: 1, color: '#FFFFFF', fontSize: 21, fontWeight: '700' },
  tileTitle: { flex: 1, color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
