import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  CardTitle,
  Footnote,
  go,
  Icon,
  IconBadge,
  Muted,
  Row,
  Screen,
  type IconName,
} from '@/components/engram';
import { C } from '@/constants/engram';
import type { Href } from 'expo-router';

function SectionCard({
  icon,
  iconColor,
  title,
  subtitle,
  children,
}: {
  icon: IconName;
  iconColor?: string;
  title: string;
  subtitle: string;
  children?: React.ReactNode;
}) {
  return (
    <Card style={{ gap: 14 }}>
      <Row gap={14} style={{ alignItems: 'center' }}>
        <IconBadge name={icon} size={46} color={iconColor} />
        <View style={{ flex: 1 }}>
          <CardTitle>{title}</CardTitle>
          <Muted>{subtitle}</Muted>
        </View>
      </Row>
      {children}
    </Card>
  );
}

function ButtonPair({ items }: { items: [string, Href][] }) {
  return (
    <Row gap={12}>
      {items.map(([label, href]) => (
        <Button key={label} label={label} variant="secondary" size="md" href={href} style={{ flex: 1 }} />
      ))}
    </Row>
  );
}

export default function LegacyScreen() {
  return (
    <Screen
      title="Legacy"
      subtitle="Your story, protected through time."
      titleAside={
        <Pressable onPress={() => go('/create-legacy-lesson')} style={styles.lessonChip}>
          <Icon name="bookOpen" size={22} color={C.cyan} />
          <Text style={styles.lessonChipText}>Legacy Lessons</Text>
        </Pressable>
      }>
      <Card highlight style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <IconBadge name="balance" size={46} />
        <View style={{ flex: 1 }}>
          <CardTitle>Your legacy space</CardTitle>
          <Muted>Organize people, permissions, lessons and release.</Muted>
        </View>
      </Card>

      <SectionCard icon="people" title="Beneficiaries" subtitle="Manage trusted people and their access.">
        <ButtonPair
          items={[
            ['Add / Edit Beneficiary', '/add-beneficiary'],
            ['Beneficiary Access', '/beneficiary-access'],
          ]}
        />
      </SectionCard>

      <SectionCard icon="shieldCheck" title="Legacy Policies" subtitle="Choose what can be shared, and when.">
        <ButtonPair
          items={[
            ['Access Rule Editor', '/access-rule'],
            ['APL Validation', '/apl-validation'],
          ]}
        />
      </SectionCard>

      <SectionCard icon="doc" iconColor={C.magenta} title="Legacy Lessons" subtitle="Save advice, values and stories for the future.">
        <Button label="+ Create a legacy lesson" size="md" href="/create-legacy-lesson" />
      </SectionCard>

      <SectionCard icon="clock" iconColor={C.amber} title="Release Status" subtitle="Check whether your release conditions are met.">
        <Button label="View release status" variant="secondary" size="md" href="/release-status" />
      </SectionCard>

      <Footnote color={C.cyan}>Your memories stay private until access is authorized.</Footnote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lessonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#111836',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  lessonChipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
});
