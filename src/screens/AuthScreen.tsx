import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Button, Field, Press, Title } from '../components/ui';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../theme';

export function AuthScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signUp, setSignUp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const submit = async () => {
    setMessage('');
    if (!email.includes('@') || password.length < 8) return setMessage('Enter your email and a password of 8 or more characters.');
    setBusy(true);
    const creds = { email: email.trim(), password };
    const { data, error } = signUp ? await supabase.auth.signUp(creds) : await supabase.auth.signInWithPassword(creds);
    if (error) setMessage(error.message);
    else if (!data.session) setMessage('Check your email to confirm your account, then sign in.');
    setBusy(false);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.paper }} behavior="padding">
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 28 }} keyboardShouldPersistTaps="handled">
        <Animated.View entering={FadeInDown.duration(350)} style={{ gap: 14 }}>
          <Title style={{ fontSize: 48 }}>DoDot<Text style={{ color: colors.accent }}>.</Text></Title>
          <Text style={{ fontFamily: fonts.body, color: colors.muted, marginBottom: 12 }}>Daily diary with manage day</Text>
          <Field placeholder="Email" keyboardType="email-address" autoComplete="email" value={email} onChangeText={setEmail} />
          <Field placeholder="Account password" secureTextEntry value={password} onChangeText={setPassword} />
          <Button title={signUp ? 'Create account' : 'Sign in'} busy={busy} onPress={submit} />
          <Press onPress={() => { setSignUp(!signUp); setMessage(''); }}>
            <Text style={{ fontFamily: fonts.bold, color: colors.violet, textAlign: 'center', padding: 8 }}>{signUp ? 'I already have an account' : 'Create a new account'}</Text>
          </Press>
          {!!message && <Text style={{ fontFamily: fonts.medium, color: colors.ink, textAlign: 'center' }}>{message}</Text>}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
