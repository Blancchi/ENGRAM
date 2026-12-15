import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, Footnote, goBack, Icon, IconBadge, Muted, Notice, Screen, s, type IconName } from '@/components/engram';
import { C } from '@/constants/engram';

const MODES: { id: string; icon: IconName; description: string; tag: string; tint: string }[] = [
  { id: 'Verbatim', icon: 'doc', description: 'Saved exactly as you wrote it, with no suggestions.', tag: 'No wording changes', tint: C.cyan },
  {
    id: 'Light Fix',
    icon: 'edit',
    description: 'Suggests fixes for common typos, capitals and spacing. Your original entry is not changed.',
    tag: 'Suggestions only',
    tint: '#B98CFF',
  },
  {
    id: 'Review',
    icon: 'list',
    description: 'Saved exactly as you wrote it and marked for review. AI suggestions are not available yet.',
    tag: 'No suggestions yet',
    tint: '#B98CFF',
  },
];

export default function WritingModesScreen() {
  const [mode, setMode] = useState('Verbatim');

  return (
    <Screen title="Writing Modes" subtitle="See how each mode handles your writing.">
      <View style={{ gap: 8, marginTop: 8 }}>
        <Text style={[s.sectionTitle, { fontSize: 19 }]}>How would you like ENGRAM to help?</Text>
        <Muted>Choose a writing mode. Your original entry stays safe.</Muted>
      </View>

      {MODES.map((m) => {
        const selected = mode === m.id;
        return (
          <Pressable
            key={m.id}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => setMode(m.id)}
            style={[s.card, { flexDirection: 'row', gap: 16, paddingVertical: 22 }, selected && { borderColor: C.cyan, borderWidth: 2 }]}>
            <IconBadge name={m.icon} size={50} color={m.tint} bg={selected ? '#16294D' : '#1E1E48'} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={[s.cardTitle, { fontSize: 21 }]}>{m.id}</Text>
              <Muted style={{ fontSize: 15, lineHeight: 22 }}>{m.description}</Muted>
              <Text style={{ color: m.tint, fontWeight: '700', marginTop: 8 }}>{m.tag}</Text>
            </View>
            {selected ? (
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#19A6E8', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="check" size={18} color="#FFFFFF" />
              </View>
            ) : (
              <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: C.textMuted }} />
            )}
          </Pressable>
        );
      })}

      <Notice icon="shield" tone="info" title="Your original is always preserved">
        Light Fix suggestions are shown separately and never replace your words.
      </Notice>
      {/* The mode is chosen per entry in the Diary Editor and saved with it; this screen explains the modes. */}
      <Button label="Back to editor" onPress={() => goBack('/diary-editor')} style={{ marginTop: 24 }} />
      <Footnote>You are always in control of your words.</Footnote>
    </Screen>
  );
}
