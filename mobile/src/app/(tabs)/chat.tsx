import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BotAvatar, Eyebrow, Gradient, Icon, ListCard, Pill, Screen, SectionHeader } from '@/components/engram';
import { C } from '@/constants/engram';
import { formatTimestamp } from '@/services/api';

type Source = { title: string; date: string };
type Message = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  /** When the message was sent or received (ISO 8601). Shown on every message. */
  sentAt: string;
  checked?: boolean;
  sources?: Source[];
};

/** A fresh greeting, stamped with the time the conversation starts. */
function makeIntro(): Message {
  return {
    id: 0,
    role: 'assistant',
    text: 'I can help you explore memories saved in your diary. I’ll use only entries you are authorized to access and show their sources.',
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

const SUGGESTIONS = ['What were my goals this year?', 'What lessons did I save?'];

function AssistantBubble({ message }: { message: Message }) {
  return (
    <View style={styles.assistantRow}>
      <BotAvatar size={50} />
      <View style={styles.assistantBubble}>
        <Text style={styles.who}>ENGRAM</Text>
        <Text style={styles.msg}>{message.text}</Text>
        <View style={{ marginTop: 8 }}>
          <Pill tone="cyan" label={message.id === 0 ? 'Memory-aware chat' : 'Access-checked answer'} />
        </View>
        <MessageTime sentAt={message.sentAt} />
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>(() => [makeIntro()]);

  const send = (raw = input) => {
    const text = raw.trim();
    if (!text) return;
    // TODO: send `text` to the backend AI Memory Assistant. The backend authorizes entries
    // first; only the access-checked answer and its dated sources come back here.
    // TODO: when the assistant is connected, stamp the reply with the time it actually arrives.
    const now = new Date().toISOString();
    setMessages((m) => [
      ...m,
      { id: m.length, role: 'user', text, sentAt: now },
      {
        id: m.length + 1,
        role: 'assistant',
        sentAt: now,
        text: 'The AI Memory Assistant is not connected yet. Once it is, answers will cite only entries you are authorized to access.',
        sources: [],
      },
    ]);
    setInput('');
  };

  const latestSources = [...messages].reverse().find((m) => m.sources)?.sources;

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
              style={styles.composerInput}
            />
            <Pressable accessibilityLabel="Send" onPress={() => send()}>
              <Gradient style={styles.sendBtn}>
                <Icon name="send" size={20} color="#FFFFFF" />
              </Gradient>
            </Pressable>
          </View>
        </View>
      }>
      <View style={styles.convBar}>
        <Pressable onPress={() => setMessages([makeIntro()])} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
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
          <AssistantBubble key={m.id} message={m} />
        ),
      )}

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

      {latestSources ? (
        <>
          <SectionHeader action={{ label: `${latestSources.length} entries found` }}>Authorized sources</SectionHeader>
          {latestSources.map((src) => (
            <ListCard key={src.title} icon="doc" title={src.title} subtitle={`${src.date} · Diary entry`} href="/authorized-source" />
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
