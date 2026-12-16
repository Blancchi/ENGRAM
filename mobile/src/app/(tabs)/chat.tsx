import { Fragment, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BotAvatar, ErrorCard, Eyebrow, Gradient, Icon, ListCard, Pill, Screen, SectionHeader } from '@/components/engram';
import { C } from '@/constants/engram';
import { askAssistant, errorMessage, formatTimestamp, MAX_QUESTION_LENGTH, type AssistantAnswer } from '@/services/api';

type Message = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  /** When the message was sent or received (ISO 8601). Shown on every message. */
  sentAt: string;
  /** The backend's own result. Set only on answers, not on the greeting. */
  status?: AssistantAnswer['status'];
  /** Demo memories that support the answer. Empty when none were found. */
  sources?: AssistantAnswer['sources'];
};

/** A fresh greeting, stamped with the time the conversation starts. */
function makeIntro(): Message {
  return {
    id: 0,
    role: 'assistant',
    text: 'I can answer questions about a small set of fictional demo memories and show the sources. Questions go to an online AI service, so please don’t include personal details.',
    sentAt: new Date().toISOString(),
  };
}

/** "Dec 12, 2026 · 10:40 PM" under each message. */
function MessageTime({ sentAt, align = 'left' }: { sentAt: string; align?: 'left' | 'right' }) {
  return (
    <Text accessibilityLabel={`Sent ${formatTimestamp(sentAt)}`} style={[styles.time, { textAlign: align }, align === 'right' && { color: '#B4BAE0' }]}>
      {formatTimestamp(sentAt)}
    </Text>
  );
}

/** Each can be answered from the backend's demo memories. */
const SUGGESTIONS = [
  'How do I cook the family adobo?',
  'How does the envelope budget work?',
  'Where was the Independence Day parade?',
];

function pillLabel(status: Message['status']): string {
  if (!status) return 'Demo memories only';
  return status === 'answered' ? 'Based on demo memories' : 'No matching demo memory';
}

function AssistantBubble({ message }: { message: Message }) {
  return (
    <View style={styles.assistantRow}>
      <BotAvatar size={50} />
      <View style={styles.assistantBubble}>
        <Text style={styles.who}>ENGRAM</Text>
        <Text style={styles.msg}>{message.text}</Text>
        <View style={{ marginTop: 8 }}>
          <Pill tone="cyan" label={pillLabel(message.status)} />
        </View>
        <MessageTime sentAt={message.sentAt} />
      </View>
    </View>
  );
}

/** Shown while waiting for an answer. */
function PendingBubble() {
  return (
    <View style={styles.assistantRow} accessibilityLiveRegion="polite">
      <BotAvatar size={50} />
      <View style={styles.assistantBubble}>
        <Text style={styles.who}>ENGRAM</Text>
        <View style={styles.pendingRow}>
          <ActivityIndicator size="small" color={C.cyan} />
          <Text style={[styles.msg, { flex: 1 }]}>Looking through the demo memories…</Text>
        </View>
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>(() => [makeIntro()]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Blocks a second send immediately, before `pending` has re-rendered the screen. */
  const sending = useRef(false);
  /** Changes with every new conversation, so late replies to an old one are ignored. */
  const conversation = useRef(0);

  const send = async (raw = input) => {
    const text = raw.trim();
    if (!text || sending.current) return;
    if (text.length > MAX_QUESTION_LENGTH) {
      setError(`Please keep your question to ${MAX_QUESTION_LENGTH} characters or fewer.`);
      return;
    }
    sending.current = true;
    const current = conversation.current;
    setPending(true);
    setError(null);
    setInput('');
    setMessages((m) => {
      // A trailing question has no answer because it failed. Replace it, so a retry is not shown twice.
      const answered = m[m.length - 1].role === 'user' ? m.slice(0, -1) : m;
      return [...answered, { id: answered.length, role: 'user', text, sentAt: new Date().toISOString() }];
    });
    try {
      const { status, answer, sources } = await askAssistant(text);
      if (current !== conversation.current) return;
      setMessages((m) => [
        ...m,
        { id: m.length, role: 'assistant', text: answer, status, sources, sentAt: new Date().toISOString() },
      ]);
    } catch (e) {
      if (current !== conversation.current) return;
      setError(errorMessage(e));
      // Put the question back so it can be sent again, unless something new was typed.
      setInput((value) => value || text);
    } finally {
      if (current === conversation.current) {
        sending.current = false;
        setPending(false);
      }
    }
  };

  const startNewConversation = () => {
    conversation.current += 1;
    sending.current = false;
    setPending(false);
    setError(null);
    setInput('');
    setMessages([makeIntro()]);
  };

  return (
    <Screen
      title="AI Chat"
      subtitle="Talk with your personal memory companion."
      showProfile={false}
      titleAside={<BotAvatar size={72} />}
      footer={
        <View style={styles.composerWrap}>
          <View style={styles.composer}>
            <TextInput
              placeholder="Ask ENGRAM about your memories..."
              placeholderTextColor={C.textMuted}
              value={input}
              onChangeText={setInput}
              onSubmitEditing={() => send()}
              returnKeyType="send"
              maxLength={MAX_QUESTION_LENGTH}
              style={styles.composerInput}
            />
            <Pressable
              accessibilityLabel="Send"
              accessibilityState={{ disabled: pending, busy: pending }}
              disabled={pending}
              onPress={() => send()}
              style={pending && { opacity: 0.5 }}>
              <Gradient style={styles.sendBtn}>
                <Icon name="send" size={20} color="#FFFFFF" />
              </Gradient>
            </Pressable>
          </View>
        </View>
      }>
      <View style={styles.convBar}>
        <Pressable onPress={startNewConversation} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="plus" size={18} color={C.textSoft} />
          <Text style={{ color: C.textSoft, fontSize: 14 }}>New conversation</Text>
        </Pressable>
        {/* TODO: conversation history */}
        <Text style={{ color: C.cyan, fontSize: 14 }}>History</Text>
      </View>

      <Eyebrow style={{ marginTop: 8 }}>Today</Eyebrow>

      {messages.map((m) =>
        m.role === 'user' ? (
          <View key={m.id} style={styles.userBubble}>
            <Text style={styles.msgUser}>{m.text}</Text>
            <MessageTime sentAt={m.sentAt} align="right" />
          </View>
        ) : (
          <Fragment key={m.id}>
            <AssistantBubble message={m} />
            {m.sources?.length ? (
              <>
                <SectionHeader action={{ label: `${m.sources.length} ${m.sources.length === 1 ? 'entry' : 'entries'} found` }}>
                  Demo memory sources
                </SectionHeader>
                {m.sources.map((src) => (
                  <ListCard
                    key={src.id}
                    icon="doc"
                    title={src.title}
                    subtitle={`${formatTimestamp(src.created_at)}\n“${src.excerpt}”`}
                  />
                ))}
              </>
            ) : null}
          </Fragment>
        ),
      )}
      {pending ? <PendingBubble /> : null}
      {error ? <ErrorCard title="Unable to answer" message={error} /> : null}

      {messages.length === 1 ? (
        <>
          <Text style={[styles.who, { fontSize: 18, marginTop: 12 }]}>Try asking</Text>
          {SUGGESTIONS.map((q) => (
            <Pressable key={q} onPress={() => send(q)} style={styles.suggestion}>
              <Text style={styles.suggestionText}>{q}</Text>
            </Pressable>
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  convBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: C.cardBorder,
    backgroundColor: C.card,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '80%',
    backgroundColor: '#2A2B5E',
    borderWidth: 1,
    borderColor: '#5A4FC0',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  msgUser: { color: '#FFFFFF', fontSize: 15, lineHeight: 22 },
  assistantRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  assistantBubble: {
    flex: 1,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.cardBorder,
    borderRadius: 16,
    padding: 18,
    gap: 6,
  },
  who: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  msg: { color: C.textMuted, fontSize: 14, lineHeight: 24 },
  pendingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  time: { color: C.textDim, fontSize: 11, marginTop: 6 },
  suggestion: { borderWidth: 1, borderColor: C.cardBorder, backgroundColor: C.card, borderRadius: 14, padding: 16 },
  suggestionText: { color: C.textMuted, fontSize: 14 },
  composerWrap: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40, backgroundColor: 'transparent' },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#3A4675',
    backgroundColor: C.card,
    borderRadius: 18,
    paddingLeft: 18,
    paddingRight: 12,
    minHeight: 72,
  },
  composerInput: { flex: 1, color: '#FFFFFF', fontSize: 14 },
  sendBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
