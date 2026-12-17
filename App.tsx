import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import type { Session } from '@supabase/supabase-js';
import { useFonts } from 'expo-font';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DialogHost } from './src/components/Dialog';
import { Main } from './src/Main';
import { isConfigured, storedSession, supabase } from './src/lib/supabase';
import { AuthScreen } from './src/screens/AuthScreen';
import { colors, loadThemeSetting, useThemeMode } from './src/theme';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({ PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold });
  useThemeMode(); // re-renders the whole tree when light/dark changes
  const [modeReady, setModeReady] = useState(false);
  useEffect(() => { loadThemeSetting().finally(() => setModeReady(true)); }, []);
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    // The saved login first (works offline), then let Supabase confirm it.
    storedSession().then((saved) => {
      if (saved) return setSession(saved);
      supabase.auth.getSession().then(({ data }) => setSession(data.session)).catch(() => setSession(null));
    });
    // A failed refresh while offline must not log the user out; only a real sign out does.
    const auth = supabase.auth.onAuthStateChange((event, s) => { if (s || event === 'SIGNED_OUT') setSession(s); });
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    return () => { auth.data.subscription.unsubscribe(); app.remove(); };
  }, []);

  let screen;
  if (!isConfigured) {
    screen = <View style={{ flex: 1, justifyContent: 'center', padding: 30 }}><Text style={{ fontSize: 16, color: colors.ink }}>Supabase is not set up. Copy .env.example to .env, fill in your project URL and anon key, then restart (see README).</Text></View>;
  } else if ((!fontsLoaded && !fontError) || !modeReady || session === undefined) {
    screen = <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator size="large" color={colors.ink} /></View>;
  } else {
    screen = session ? <Main key={session.user.id} session={session} /> : <AuthScreen />;
  }
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider style={{ backgroundColor: colors.paper }}>
        {screen}
        <DialogHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
