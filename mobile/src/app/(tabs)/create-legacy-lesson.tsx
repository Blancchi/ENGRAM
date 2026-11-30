import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput } from 'react-native';

import { Button, Card, CardTitle, ChipGroup, ErrorCard, GradientBorder, Muted, Row, Screen, SelectField, TextBox, s, goBack } from '@/components/engram';
import { C, G } from '@/constants/engram';

const CATEGORIES = ['Life advice', 'Values', 'Traditions'] as const;

export default function CreateLegacyLessonScreen() {
  // `?state=error` previews the save-failure state until the backend is connected.
  const params = useLocalSearchParams<{ state?: string }>();
  const [saveError, setSaveError] = useState(params.state === 'error');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('Life advice');
  const [lesson, setLesson] = useState('');

  const save = () => {
    // TODO: save the lesson through the backend (original preserved); on failure call setSaveError(true)
    setSaveError(false);
    goBack('/legacy');
  };

  return (
    <Screen title="Create Legacy Lesson" subtitle="Pass your wisdom, values, and stories forward.">
      <TextBox label="Lesson title" placeholder="A lesson worth passing on" value={title} onChangeText={setTitle} />

      <Text style={[s.label, { marginTop: 8 }]}>Category</Text>
      <ChipGroup options={CATEGORIES} value={category} onChange={setCategory} equal />

      <Text style={[s.label, { marginTop: 8 }]}>Your lesson</Text>
      <GradientBorder gradient={G.primaryDiag} width={1.5} radius={18} fill={C.input}>
        <TextInput
          multiline
          textAlignVertical="top"
          placeholder="Write a story, advice, or value you want future generations to remember..."
          placeholderTextColor={C.textMuted}
          value={lesson}
          onChangeText={setLesson}
          style={{ color: C.textSoft, fontSize: 16, lineHeight: 26, minHeight: 170, padding: 16 }}
        />
      </GradientBorder>

      <SelectField label="Who can view this?" value="Private • Only you" />

      {saveError ? (
        <>
          <ErrorCard title="Unable to save lesson" message="Something went wrong while saving your legacy lesson. Please try again." />
          <Row gap={14} style={{ paddingHorizontal: 20 }}>
            <Button label="Cancel" variant="outline" onPress={() => goBack('/legacy')} style={{ flex: 1 }} />
            <Button label="Save legacy lesson" onPress={save} style={{ flex: 1.3 }} size="md" />
          </Row>
        </>
      ) : (
        <>
          <Card>
            <CardTitle style={{ fontSize: 17 }}>Original lesson preserved</CardTitle>
            <Muted>You can edit or share it later through a policy.</Muted>
          </Card>
          <Button label="Save legacy lesson" onPress={save} />
        </>
      )}
    </Screen>
  );
}
