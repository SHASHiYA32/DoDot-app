import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { Alert } from '../components/Dialog';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Button, Field, Press, Title } from '../components/ui';
import { passcodeProblem, type VaultRecord } from '../lib/crypto';
import { eraseDiary } from '../lib/diary';
import * as vault from '../lib/vault';
import { colors, fonts, type DiaryTheme } from '../theme';

type Props = { userId: string; theme: DiaryTheme; onUnlock: (dek: Uint8Array) => void };

export function LockScreen({ userId, theme, onUnlock }: Props) {
  const [record, setRecord] = useState<VaultRecord | null | undefined>(undefined);
  const [loadError, setLoadError] = useState('');
  const [pass, setPass] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [bio, setBio] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [created, setCreated] = useState<{ dek: Uint8Array; code: string } | null>(null);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setRecord(await vault.fetchVault(userId));
      setBio((await vault.biometricsEnabled(userId)) && vault.biometricsAvailable());
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, [userId]);
  useEffect(() => { load(); }, [load]);

  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    await new Promise((r) => setTimeout(r, 30)); // let the spinner appear before the key maths
    try { await work(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const fingerprint = () => attempt(async () => onUnlock(await vault.unlockWithBiometrics(userId)));

  const create = () => attempt(async () => {
    const problem = passcodeProblem(pass) ?? (pass !== again ? 'The two entries do not match.' : null);
    if (problem) throw new Error(problem);
    const made = await vault.setupVault(userId, pass);
    setCreated({ dek: made.dek, code: made.recoveryCode });
  });

  const reset = () => Alert.alert('Erase diary?', 'All diary entries and photos will be deleted for ever. Tasks are kept.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Erase', style: 'destructive', onPress: () => attempt(async () => {
      await eraseDiary(userId); await vault.disableBiometrics(userId); setForgot(false); setPass(''); setRecord(null);
    }) },
  ]);

  const text = { fontFamily: fonts.body, color: theme.muted, textAlign: 'center' as const, lineHeight: 21 };
  let content;
  if (loadError) content = <><Text style={text}>{loadError}</Text><Button title="Try again" color={theme.accent} onPress={load} /></>;
  else if (record === undefined) content = <ActivityIndicator color={theme.accent} />;
  else if (created) content = (
    <>
      <Title style={{ color: theme.ink, textAlign: 'center' }}>Save your recovery code</Title>
      <Text style={text}>Write it on paper. It is the only way in if you forget your PIN. It is shown once.</Text>
      <Text selectable style={{ fontFamily: fonts.bold, fontSize: 20, lineHeight: 32, letterSpacing: 1, textAlign: 'center', color: theme.ink, backgroundColor: theme.card, borderRadius: 18, padding: 18 }}>{created.code}</Text>
      <Button title="I wrote it down" color={theme.accent} onPress={() => onUnlock(created.dek)} />
    </>
  );
  else if (record === null) content = (
    <>
      <Title style={{ color: theme.ink, textAlign: 'center' }}>Lock your diary</Title>
      <Text style={text}>Choose a PIN (6+ digits) or a password (8+ characters). A long password is the strongest.</Text>
      <Field placeholder="PIN or password" secureTextEntry value={pass} onChangeText={setPass} />
      <Field placeholder="Type it again" secureTextEntry value={again} onChangeText={setAgain} />
      <Button title="Create lock" color={theme.accent} busy={busy} onPress={create} />
    </>
  );
  else content = (
    <>
      <View style={{ alignSelf: 'center', backgroundColor: theme.card, borderRadius: 40, padding: 22 }}>
        <Ionicons name="lock-closed" size={36} color={theme.accent} />
      </View>
      <Title style={{ color: theme.ink, textAlign: 'center' }}>{forgot ? 'Recover diary' : 'Your diary is locked'}</Title>
      <Field placeholder={forgot ? 'Recovery code' : 'PIN or password'} secureTextEntry={!forgot} autoCapitalize={forgot ? 'characters' : 'none'} value={pass} onChangeText={setPass} />
      <Button title={forgot ? 'Recover' : 'Unlock'} color={theme.accent} busy={busy}
        onPress={() => attempt(async () => onUnlock(await (forgot ? vault.recover(userId, record, pass) : vault.unlock(userId, record, pass))))} />
      {bio && !forgot && <Button title="Use fingerprint" color={theme.card} textColor={theme.ink} onPress={fingerprint} />}
      <Press onPress={() => { setForgot(!forgot); setPass(''); setError(''); }}><Text style={text}>{forgot ? 'Back to PIN' : 'Forgot PIN?'}</Text></Press>
      {forgot && <Press onPress={reset}><Text style={[text, { color: theme.accent }]}>Lost the code too? Erase diary</Text></Press>}
      {forgot && <Text style={text}>After recovering, set a new PIN in the You tab.</Text>}
    </>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 28, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <Animated.View entering={FadeIn.duration(250)} style={{ gap: 14 }}>
          {content}
          {!!error && <Text accessibilityLiveRegion="polite" style={[text, { color: theme.ink, fontFamily: fonts.bold }]}>{error}</Text>}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
