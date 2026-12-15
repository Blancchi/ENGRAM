import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { Button, ChipGroup, ErrorCard, ListRow, Muted, Notice, Screen, Segmented, TextBox, s } from '@/components/engram';
import { DisclaimerDetailsModal, LegalDisclaimerCard } from '@/components/engram/disclaimer';
import { C } from '@/constants/engram';
import { createEntry, dateInputToIso, errorMessage, WRITING_MODES, type WritingMode } from '@/services/api';

const MAX_TITLE = 200;
const MAX_CONTENT = 20_000;
const MODE_LABELS = WRITING_MODES.map((m) => m.label);

export default function DiaryEditorScreen() {
  // `?state=error` still previews the save-failure state for design review.
  const params = useLocalSearchParams<{ state?: string }>();
  const [saveError, setSaveError] = useState<string | null>(
    params.state === 'error' ? 'Something went wrong while saving your entry. Please try again.' : null,
  );
  const [kind, setKind] = useState<string>('Diary Entry');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [story, setStory] = useState('');
  const [mode, setMode] = useState<WritingMode>('verbatim');
  const [saving, setSaving] = useState(false);
  // Synchronous guard: `saving` only updates on the next render, so two fast taps could both
  // pass it. Entries are append-only, so a duplicate save would be permanent.
  const savingRef = useRef(false);
  const [disclaimerOpen, setDisclaimerOpen] = useState(false);
  const isLetter = kind === 'Letter';
  const modeInfo = WRITING_MODES.find((m) => m.value === mode) ?? WRITING_MODES[0];

  const validate = (): string | null => {
    if (!title.trim()) return 'Please add a title.';
    if (title.length > MAX_TITLE) return `Title must be at most ${MAX_TITLE} characters.`;
    if (!story.trim()) return 'Please write something before saving.';
    if (story.length > MAX_CONTENT) return `Your entry must be at most ${MAX_CONTENT.toLocaleString()} characters.`;
    if (dateInputToIso(date) === null) return 'Use the date format YYYY-MM-DD, or leave it empty for today.';
    return null;
  };

  const save = async () => {
    if (savingRef.current) return;
    const problem = validate();
    if (problem) {
      setSaveError(problem);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      // The original text is sent exactly as typed (no trimming): the backend stores it unchanged.
      const { entry } = await createEntry({
        title,
        content: story,
        writing_mode: mode,
        created_at: dateInputToIso(date) ?? undefined,
      });
      // Tab screens stay mounted, so clear the form for the next entry.
      setTitle('');
      setDate('');
      setStory('');
      setMode('verbatim');
      router.push({ pathname: '/entry-details', params: { seq: String(entry.append_seq), saved: String(entry.append_seq) } });
    } catch (error) {
      setSaveError(errorMessage(error));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Screen title="Diary / Letter Editor" subtitle="Capture your thoughts in your own words.">
      <Segmented options={['Diary Entry', 'Letter']} value={kind} onChange={setKind} />
      {/* Letters are the Letter of Wishes: always remind the user it is not a legal will. */}
      {isLetter ? <LegalDisclaimerCard onViewDetails={() => setDisclaimerOpen(true)} /> : null}
      <TextBox label="Title" placeholder="A day worth remembering" value={title} onChangeText={setTitle} maxLength={MAX_TITLE} />

      <TextBox
        label="Date (optional)"
        placeholder="YYYY-MM-DD · empty = today"
        value={date}
        onChangeText={setDate}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="numbers-and-punctuation"
      />

      <Text style={[s.label, { marginTop: 8 }]}>Your story</Text>
      <View style={[s.inputWrap, { flexDirection: 'column', alignItems: 'stretch', padding: 12 }]}>
        <TextInput
          multiline
          textAlignVertical="top"
          placeholder={'Write your thoughts here...'}
          placeholderTextColor={C.textMuted}
          value={story}
          onChangeText={setStory}
          maxLength={MAX_CONTENT}
          style={{ color: C.textSoft, fontSize: 15, lineHeight: 26, minHeight: 240 }}
        />
        <Text style={{ color: C.textMuted, fontSize: 12 }}>Your original writing is saved exactly as typed.</Text>
      </View>

      <Text style={[s.label, { marginTop: 8 }]}>Writing mode</Text>
      <ChipGroup
        options={MODE_LABELS}
        value={modeInfo.label}
        onChange={(label) => setMode(WRITING_MODES.find((m) => m.label === label)?.value ?? 'verbatim')}
        equal
      />
      <Muted>{modeInfo.description}</Muted>

      <Text style={[s.label, { marginTop: 8 }]}>Entry privacy</Text>
      <View style={[s.card, { paddingVertical: 4 }]}>
        <ListRow icon="shield" title="Private" subtitle="Only you can view this entry" />
      </View>

      {isLetter ? (
        <Notice icon="alert" tone="info" title="Letters are not connected yet">
          Saving is available for diary entries only in this build.
        </Notice>
      ) : null}

      {saveError ? <ErrorCard title="Unable to save entry" message={saveError} /> : null}

      <Button
        label={saving ? 'Saving…' : 'Save entry'}
        onPress={save}
        disabled={saving || isLetter}
        style={{ marginTop: 8 }}
      />
      <Button label="About writing modes" variant="ghost" size="md" href="/writing-modes" />

      <DisclaimerDetailsModal visible={disclaimerOpen} onClose={() => setDisclaimerOpen(false)} />
    </Screen>
  );
}
