import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, Field, Press, Title } from '../components/ui';
import { passcodeProblem } from '../lib/crypto';
import * as vault from '../lib/vault';
import { colors, diaryThemes, fonts } from '../theme';

type Props = {
  userId: string; email: string; dek: Uint8Array | null; themeId: string;
  onTheme: (id: string) => void; onLock: () => void; onSignOut: () => void; goDiary: () => void;
};

export function SettingsScreen({ userId, email, dek, themeId, onTheme, onLock, onSignOut, goDiary }: Props) {
  const [bio, setBio] = useState(false);
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const canBio = vault.biometricsAvailable();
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

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 14 }} keyboardShouldPersistTaps="handled">
      <Title>You</Title>
      <Text style={s.muted}>{email}</Text>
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
      <Button title="Sign out" color={colors.card} textColor={colors.danger} onPress={onSignOut} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 24, padding: 18, gap: 12 },
  h: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  muted: { fontFamily: fonts.body, color: colors.muted },
  themeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, fontFamily: fonts.medium, color: colors.ink },
});
