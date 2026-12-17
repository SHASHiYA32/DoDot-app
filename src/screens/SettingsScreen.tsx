import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Alert } from '../components/Dialog';
import { Button, Field, Press, Title } from '../components/ui';
import { UpdateCard } from '../components/UpdateCard';
import { getStatus, subscribeStatus } from '../lib/store';
import { passcodeProblem } from '../lib/crypto';
import { deleteAccount } from '../lib/account';
import * as vault from '../lib/vault';
import { Chip } from '../components/Fields';
import type { Moods } from '../useMoods';
import { colors, diaryThemes, fonts, getThemeSetting, setThemeSetting, themed, type ThemeMode } from '../theme';

type Props = {
  userId: string; email: string; dek: Uint8Array | null; themeId: string; moods: Moods;
  onTheme: (id: string) => void; onLock: () => void; onSignOut: () => void; goDiary: () => void;
};

export function SettingsScreen({ userId, email, dek, themeId, moods, onTheme, onLock, onSignOut, goDiary }: Props) {
  const [bio, setBio] = useState(false);
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');
  const [erasing, setErasing] = useState(false);
  const canBio = vault.biometricsAvailable();
  const sync = useSyncExternalStore(subscribeStatus, getStatus, getStatus);
  useEffect(() => { vault.biometricsEnabled(userId).then(setBio); }, [userId]);

  const toggleBio = async (on: boolean) => {
    try {
      if (on) await vault.enableBiometrics(userId, dek!);
      else await vault.disableBiometrics(userId);
      setBio(on);
    } catch (e) {
      Alert.alert('Fingerprint not changed', (e as Error).message);
    }
  };
  const change = async () => {
    const problem = passcodeProblem(pass);
    if (problem) return Alert.alert(problem);
    setBusy(true);
    await new Promise((r) => setTimeout(r, 30));
    try {
      await vault.changePasscode(userId, dek!, pass);
      setPass('');
      Alert.alert('PIN changed');
    } catch (e) {
      Alert.alert('Not changed', (e as Error).message);
    }
    setBusy(false);
  };

  const renew = () => Alert.alert('Make a new recovery code?', 'The old code will stop working.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Make new code', onPress: async () => {
      try { setCode(await vault.renewRecoveryCode(userId, dek!)); } catch (e) { Alert.alert('Not changed', (e as Error).message); }
    } },
  ]);

  const erase = () => {
    if (!password) return Alert.alert('Type your account password first.');
    Alert.alert('Delete account for ever?', 'Your diary, photos, tasks and login will be erased. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete everything', style: 'destructive', onPress: async () => {
        setErasing(true);
        try {
          await deleteAccount(userId, email, password); // signs out, so this screen closes
        } catch (e) {
          Alert.alert('Account not deleted', (e as Error).message);
          setErasing(false);
        }
      } },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 14 }} keyboardShouldPersistTaps="handled">
      <Title>You</Title>
      <Text style={s.muted}>{email}</Text>
      <View style={s.card}>
        <Text style={s.h}>Appearance</Text>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {(['system', 'light', 'dark'] as ThemeMode[]).map((m) => (
            <Chip key={m} text={m[0].toUpperCase() + m.slice(1)} on={getThemeSetting() === m} onPress={() => setThemeSetting(m)} label={`${m} appearance`} />
          ))}
        </View>
        <Text style={s.muted}>One look, two moods. System follows your phone.</Text>
        <View style={s.themeRow}>
          <Text style={[s.label, { flex: 1 }]}>Daily mood reminder (8 PM)</Text>
          <Switch value={moods.remind} onValueChange={moods.setRemind} accessibilityLabel="Daily mood reminder" />
        </View>
      </View>
      <View style={s.card}>
        <Text style={s.h}>Diary theme</Text>
        {diaryThemes.map((t) => (
          <Press key={t.id} style={s.themeRow} onPress={() => onTheme(t.id)}>
            <View style={[s.swatch, { backgroundColor: t.bg, borderColor: t.accent }]}>{t.florals && <Ionicons name="flower" size={16} color={t.accent} />}</View>
            <Text style={s.label}>{t.name}</Text>
            {t.id === themeId && <Ionicons name="checkmark-circle" size={22} color={colors.mint} />}
          </Press>
        ))}
      </View>
      <View style={s.card}>
        <Text style={s.h}>Diary security</Text>
        {!dek ? (
          <>
            <Text style={s.muted}>Unlock the diary to change fingerprint or PIN.</Text>
            <Button title="Unlock diary" onPress={goDiary} />
          </>
        ) : (
          <>
            <View style={s.themeRow}>
              <Text style={s.label}>Unlock with fingerprint</Text>
              <Switch value={bio} onValueChange={toggleBio} disabled={!canBio} trackColor={{ true: colors.mint }} />
            </View>
            {!canBio && <Text style={s.muted}>Add a fingerprint in your phone settings first.</Text>}
            <Field placeholder="New PIN or password" secureTextEntry value={pass} onChangeText={setPass} />
            <Button title="Change PIN" busy={busy} onPress={change} />
            <Button title="New recovery code" onPress={renew} />
            {!!code && !!dek && <Text selectable style={s.h}>Write this down: {code}</Text>}
            <Button title="Lock diary now" color={colors.accent} onPress={onLock} />
          </>
        )}
      </View>
      <View style={s.card}>
        <Text style={s.h}>Sync</Text>
        <Text style={s.muted}>{sync.pending ? `${sync.pending} change(s) waiting to be sent.` : 'Everything is saved online.'}</Text>
        {!!sync.pending && !!sync.error && <Text style={s.muted}>Last problem: {sync.error}</Text>}
        {!!sync.dropped && <Text style={[s.muted, { color: colors.danger }]}>{sync.dropped} change(s) were rejected by the server.</Text>}
      </View>
      <UpdateCard />
      <Button title="Sign out" color={colors.card} textColor={colors.ink} onPress={onSignOut} />
      <View style={s.card}>
        <Text style={[s.h, { color: colors.danger }]}>Delete account</Text>
        <Text style={s.muted}>Erases your login and all your data: diary, photos and tasks.</Text>
        {deleting ? (
          <>
            <Field placeholder="Account password" secureTextEntry value={password} onChangeText={setPassword} />
            <Button title="Delete account and all data" color={colors.danger} busy={erasing} onPress={erase} />
            <Button title="Cancel" color={colors.paper} textColor={colors.ink} onPress={() => { setDeleting(false); setPassword(''); }} />
          </>
        ) : (
          <Button title="Delete my account" color={colors.paper} textColor={colors.danger} onPress={() => setDeleting(true)} />
        )}
      </View>
    </ScrollView>
  );
}

const s = themed(() => StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 24, padding: 18, gap: 12 },
  h: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  muted: { fontFamily: fonts.body, color: colors.muted },
  themeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, fontFamily: fonts.medium, color: colors.ink },
}));
