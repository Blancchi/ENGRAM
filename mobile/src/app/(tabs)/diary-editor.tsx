import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { Button, ErrorCard, ListRow, Row, Screen, Segmented, TextBox, s, goBack } from '@/components/engram';
import { DisclaimerDetailsModal, LegalDisclaimerCard } from '@/components/engram/disclaimer';
import { C } from '@/constants/engram';

export default function DiaryEditorScreen() {
  // `?state=error` previews the save-failure state until the backend is connected.
  const params = useLocalSearchParams<{ state?: string }>();
  const [saveError, setSaveError] = useState(params.state === 'error');
  const [kind, setKind] = useState<string>('Diary Entry');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('Nov 27, 2026');
  const [category, setCategory] = useState('Personal');
  const [story, setStory] = useState('');
  const [disclaimerOpen, setDisclaimerOpen] = useState(false);
  const isLetter = kind === 'Letter';

  const saveDraft = () => {
    // TODO: save the original entry through the backend (append-only); on failure call setSaveError(true)
    setSaveError(false);
    goBack('/diary');
  };

  return (
    <Screen title="Diary / Letter Editor" subtitle="Capture your thoughts in your own words.">
      <Segmented options={['Diary Entry', 'Letter']} value={kind} onChange={setKind} />
      {/* Letters are the Letter of Wishes: always remind the user it is not a legal will. */}
      {isLetter ? <LegalDisclaimerCard onViewDetails={() => setDisclaimerOpen(true)} /> : null}
      <TextBox label="Title" placeholder="A day worth remembering" value={title} onChangeText={setTitle} />

      <Text style={[s.label, { marginTop: 8 }]}>Date &amp; category</Text>
      <Row gap={20}>
        <TextBox placeholder="Nov 27, 2026" value={date} onChangeText={setDate} containerStyle={{ flex: 1 }} />
        <TextBox placeholder="Personal" value={category} onChangeText={setCategory} containerStyle={{ flex: 1 }} />
      </Row>

      <Text style={[s.label, { marginTop: 8 }]}>Your story</Text>
      <View style={[s.inputWrap, { flexDirection: 'column', alignItems: 'stretch', padding: 12 }]}>
        <TextInput
          multiline
          textAlignVertical="top"
          placeholder={'Write your thoughts here...'}
          placeholderTextColor={C.textMuted}
          value={story}
          onChangeText={setStory}
          style={{ color: C.textSoft, fontSize: 15, lineHeight: 26, minHeight: saveError ? 40 : 240 }}
        />
        {!saveError ? <Text style={{ color: C.textMuted, fontSize: 12 }}>Your original writing is saved separately.</Text> : null}
      </View>

      <Text style={[s.label, { marginTop: 8 }]}>Entry privacy</Text>
      <View style={[s.card, { paddingVertical: 4 }]}>
        <ListRow icon="shield" title="Private" subtitle="Only you can view this entry" />
      </View>

      {saveError ? (
        <ErrorCard title="Unable to save entry" message="Something went wrong while saving your entry. Please try again." />
      ) : null}

      <Row gap={18} style={{ marginTop: saveError ? 40 : 8 }}>
        <Button label="Save draft" variant="secondary" onPress={saveDraft} style={{ flex: 1 }} />
        <Button label="Continue to Writing Modes" size="md" href="/writing-modes" style={{ flex: 1 }} />
      </Row>

      <DisclaimerDetailsModal visible={disclaimerOpen} onClose={() => setDisclaimerOpen(false)} />
    </Screen>
  );
}
