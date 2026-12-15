import * as Updates from 'expo-updates';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme';
import { Button } from './ui';

export function UpdateCard() {
  const [status, setStatus] = useState<'idle' | 'busy' | 'ready'>('idle');
  const [message, setMessage] = useState('');

  const check = async () => {
    if (!Updates.isEnabled || __DEV__) return setMessage('Updates work only in the installed APK.');
    setStatus('busy');
    setMessage('Checking…');
    try {
      const found = await Updates.checkForUpdateAsync();
      if (!found.isAvailable) {
        setMessage('You have the latest version.');
        return setStatus('idle');
      }
      setMessage('Downloading update…');
      await Updates.fetchUpdateAsync();
      setMessage('Update downloaded.');
      setStatus('ready');
    } catch {
      setMessage('Could not check. Check your internet and try again.');
      setStatus('idle');
    }
  };

  return (
    <View style={s.card}>
      <Text style={s.h}>App update</Text>
      {!!message && <Text style={s.muted} accessibilityLiveRegion="polite">{message}</Text>}
      {status === 'ready'
        ? <Button title="Restart and update" color={colors.accent} onPress={() => Updates.reloadAsync()} />
        : <Button title="Check for update" busy={status === 'busy'} onPress={check} />}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 24, padding: 18, gap: 12 },
  h: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  muted: { fontFamily: fonts.body, color: colors.muted },
});
