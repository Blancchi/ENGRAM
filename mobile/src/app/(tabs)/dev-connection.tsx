import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, ErrorCard, InfoRow, Muted, Notice, Row, Screen, TextBox, s } from '@/components/engram';
import { C } from '@/constants/engram';
import { useApiSettings } from '@/hooks/use-api';
import {
  ApiError,
  checkHealth,
  clearDevKey,
  errorMessage,
  isValidBaseUrl,
  listEntries,
  setBaseUrl,
  setDevKey,
  verifyChain,
} from '@/services/api';

type Status = { tone: 'ok' | 'error'; title: string; message: string } | null;

/** Developer-facing error text: the user-facing message plus the error kind and HTTP status. */
function devError(error: unknown): string {
  if (error instanceof ApiError) {
    return `${error.message}\n[${error.kind}${error.status ? ` · HTTP ${error.status}` : ''}]`;
  }
  return errorMessage(error);
}

/**
 * HIDDEN DEVELOPER SCREEN (dev builds only).
 * Opened by long-pressing "App version" in Settings → About ENGRAM. Not linked anywhere
 * else and redirects away in release builds, so users and clients never see it.
 * The key is held in memory only (lost when the app restarts) and is never displayed.
 */
export default function DevConnectionScreen() {
  if (!__DEV__) return <Redirect href="/settings" />;
  return <DevConnection />;
}

function DevConnection() {
  const settings = useApiSettings();
  const [url, setUrl] = useState(settings.baseUrl);
  const [keyInput, setKeyInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const saveAndTest = async () => {
    if (!isValidBaseUrl(url)) {
      setStatus({ tone: 'error', title: 'Invalid URL', message: 'Use a URL like http://192.168.1.20:8000' });
      return;
    }
    setBaseUrl(url);
    if (keyInput.trim()) setDevKey(keyInput);
    setKeyInput('');
    setBusy(true);
    setStatus(null);
    try {
      await checkHealth();
      const entries = await listEntries();
      setStatus({
        tone: 'ok',
        title: 'Connected',
        message: `Dev diary API reachable. ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'} stored.`,
      });
    } catch (error) {
      setStatus({ tone: 'error', title: 'Connection failed', message: devError(error) });
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const result = await verifyChain();
      setStatus(
        result.valid
          ? {
              tone: 'ok',
              title: 'Hash chain valid',
              message: `${result.checked} entr${result.checked === 1 ? 'y' : 'ies'} checked. (Tamper evidence, not encryption.)`,
            }
          : {
              tone: 'error',
              title: 'Hash chain INVALID',
              message: `First invalid entry: #${result.first_invalid_seq ?? '?'} (${result.reason ?? 'unknown reason'}).`,
            },
      );
    } catch (error) {
      setStatus({ tone: 'error', title: 'Verification failed', message: devError(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Developer" subtitle="Dev builds only. Fictional entries only." back={{ label: 'Back to Settings', href: '/settings' }}>
      <Notice icon="alert" tone="danger" title="Not authentication">
        The development key is a temporary demo secret. It is kept in memory only and is cleared when the app restarts.
        Never use real diary content.
      </Notice>

      <TextBox
        label="Backend URL"
        placeholder="http://192.168.1.20:8000"
        value={url}
        onChangeText={setUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
      <TextBox
        label="Development key"
        placeholder={settings.devKey ? 'Key entered (hidden). Type to replace.' : 'Paste ENGRAM_DEV_API_KEY'}
        value={keyInput}
        onChangeText={setKeyInput}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        importantForAutofill="no"
      />

      <View style={[s.card, { paddingVertical: 4 }]}>
        <InfoRow label="Backend URL" value={settings.baseUrl || 'Not set'} />
        <InfoRow
          label="Development key"
          value={settings.devKey ? 'Entered (memory only)' : 'Not entered'}
          valueStyle={{ color: settings.devKey ? C.green : C.dangerSoft }}
          divider={false}
        />
      </View>

      {status ? (
        status.tone === 'ok' ? (
          <Notice icon="shieldCheck" tone="info" title={status.title}>
            {status.message}
          </Notice>
        ) : (
          <ErrorCard title={status.title} message={status.message} />
        )
      ) : null}

      <Button label={busy ? 'Working…' : 'Save & test connection'} onPress={saveAndTest} disabled={busy} />
      <Row gap={14}>
        <Button label="Verify hash chain" variant="secondary" size="md" onPress={verify} disabled={busy} style={{ flex: 1 }} />
        <Button
          label="Forget key"
          variant="secondary"
          size="md"
          onPress={() => {
            clearDevKey();
            setStatus(null);
          }}
          disabled={busy || !settings.devKey}
          style={{ flex: 1 }}
        />
      </Row>

      <Muted style={{ marginTop: 8 }}>
        Start the backend with ENGRAM_ENV=development and ENGRAM_DEV_API_KEY set, listening on 0.0.0.0:8000. The phone
        and computer must be on the same Wi-Fi.
      </Muted>
      <Text style={{ color: C.textDim, fontSize: 12 }}>Dev key is never logged, stored on disk or put in EXPO_PUBLIC_* variables.</Text>
    </Screen>
  );
}
