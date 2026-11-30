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
        <Tile icon="copy" color={C.violet} title="Entry Details" subtitle="Review a saved entry" href="/entry-details" />
      </Row>

      <SectionHeader action={{ label: 'View all', href: '/diary-timeline' }}>Recent memories</SectionHeader>
      {/* TODO: load recent entries from the backend */}
      <MemoryCard
        highlight
        title="A quiet Sunday afternoon"
        meta="Nov 22, 2026 • Personal"
        preview="Spent the afternoon remembering the little moments that made this week meaningful."
        href="/entry-details"
      />
      <MemoryCard
        title="My favorite family tradition"
        meta="Nov 18, 2026 • Family"
        preview="Today I wrote about an old tradition and why I want my family to remember it."
        href="/entry-details"
      />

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
