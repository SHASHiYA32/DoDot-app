import { Ionicons } from '@expo/vector-icons';
import type { Session } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ScreenCapture from 'expo-screen-capture';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, BackHandler, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DrawerShell } from './components/DrawerShell';
import { Florals } from './components/Florals';
import { TabBar, type TabId } from './components/TabBar';
import { Alert } from './components/Dialog';
import { Tour, tourNeeded } from './components/Tour';
import { Press } from './components/ui';
import { cancelReminders, onReminderTap } from './lib/notify';
import { flush, getStatus, startSync, subscribeStatus, wipeLocal } from './lib/store';
import { supabase } from './lib/supabase';
import { disableBiometrics } from './lib/vault';
import { DiaryScreen } from './screens/DiaryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LockScreen } from './screens/LockScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { RoutineScreen } from './screens/RoutineScreen';
import { TodoScreen } from './screens/TodoScreen';
import { MoodSheet } from './components/Mood';
import { colors, diaryThemes, fonts, isDark } from './theme';
import { useMoods } from './useMoods';
import { useTodos } from './useTodos';

const PICKER_LIMIT_MS = 3 * 60_000;

export function Main({ session }: { session: Session }) {
  const userId = session.user.id;
  const insets = useSafeAreaInsets();
  useEffect(() => startSync(userId), [userId]); // must stay above useTodos
  const moods = useMoods(userId);
  const todos = useTodos(userId, moods.reminders);
  const sync = useSyncExternalStore(subscribeStatus, getStatus, getStatus);
  const [tab, setTab] = useState<TabId | 'routines'>('home');
  const [tour, setTour] = useState(false);
  useEffect(() => { tourNeeded(userId).then(setTour); }, [userId]);
  useEffect(() => {
    const tap = onReminderTap((kind) => { if (kind === 'mood') { setTab('home'); setAskMood(true); } else setTab('todo'); });
    return () => tap.remove();
  }, []);
  // Ask "how is your mood?" once a day, after the tour is out of the way.
  const [askMood, setAskMood] = useState(false);
  const asked = useRef('');
  useEffect(() => {
    if (moods.shouldAsk && !tour && !todos.loading && asked.current !== moods.day) { asked.current = moods.day; setAskMood(true); }
  }, [moods.shouldAsk, moods.day, tour, todos.loading]);
  useEffect(() => {
    if (tab !== 'routines') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setTab('home'); return true; });
    return () => back.remove();
  }, [tab]);
  const [menu, setMenu] = useState(false);
  const [writing, setWriting] = useState(false);
  const [dek, setDek] = useState<Uint8Array | null>(null); // diary key: memory only
  const [themeId, setThemeId] = useState<string>(session.user.user_metadata.diaryTheme ?? 'girlish');
  useEffect(() => { AsyncStorage.getItem(`dodot.theme.${userId}`).then((t) => t && setThemeId(t)); }, [userId]);
  const theme = diaryThemes.find((t) => t.id === themeId) ?? diaryThemes[0];
  const lock = useCallback(() => setDek(null), []);
  const closeMenu = useCallback(() => setMenu(false), []);

  // Auto-lock when the app leaves the screen.
  const holding = useRef(false);
  const leftAt = useRef(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        leftAt.current = Date.now();
        if (!holding.current) lock();
      } else if (state === 'active' && holding.current && leftAt.current && Date.now() - leftAt.current > PICKER_LIMIT_MS) {
        lock();
      }
    });
    return () => sub.remove();
  }, [lock]);
  const holdLock = useCallback(async <T,>(work: () => Promise<T>) => {
    holding.current = true;
    leftAt.current = 0;
    try { return await work(); } finally { holding.current = false; }
  }, []);

  // No screenshots or recent-apps preview while the diary is open.
  useEffect(() => {
    if (!dek) return;
    ScreenCapture.preventScreenCaptureAsync('diary');
    return () => { ScreenCapture.allowScreenCaptureAsync('diary'); };
  }, [dek]);

  const changeTheme = (id: string) => {
    setThemeId(id);
    AsyncStorage.setItem(`dodot.theme.${userId}`, id);
    supabase.auth.updateUser({ data: { diaryTheme: id } });
  };
  const leave = async () => {
    lock();
    await disableBiometrics(userId);
    await cancelReminders();
    await wipeLocal();
    await supabase.auth.signOut({ scope: 'local' });
  };
  const signOut = async () => {
    await flush();
    const { pending } = getStatus();
    if (!pending) return leave();
    Alert.alert('Not everything is synced', `${pending} change(s) are only on this phone and will be lost if you sign out now.`, [
      { text: 'Stay signed in', style: 'cancel' }, { text: 'Sign out anyway', style: 'destructive', onPress: leave },
    ]);
  };

  const onDiary = tab === 'diary';
  const dark = onDiary ? !theme.florals : isDark();

  return (
    <View style={{ flex: 1 }}>
    <DrawerShell open={menu} onClose={closeMenu} items={[
      { label: 'Today', icon: 'sunny-outline', onPress: () => setTab('home') },
      { label: 'Tasks', icon: 'checkmark-circle-outline', onPress: () => setTab('todo') },
      { label: 'Routines', icon: 'repeat-outline', onPress: () => setTab('routines') },
      { label: 'Diary', icon: 'book-outline', onPress: () => setTab('diary') },
      { label: 'Themes and security', icon: 'color-palette-outline', onPress: () => setTab('settings') },
      { label: 'App tour', icon: 'compass-outline', onPress: () => setTour(true) },
      { label: 'Lock diary', icon: 'lock-closed-outline', onPress: lock },
      { label: 'Sign out', icon: 'log-out-outline', onPress: signOut },
    ]}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: onDiary ? theme.bg : colors.paper }}>
        {onDiary && theme.florals && <Florals />}
        <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10, opacity: writing ? 0 : 1 }} pointerEvents={writing ? 'none' : 'auto'}>
          {(!sync.online || (sync.pending > 0 && !!sync.error)) && (
            <Text accessibilityLiveRegion="polite" style={{ flex: 1, fontFamily: fonts.bold, fontSize: 12, color: onDiary ? theme.muted : colors.muted }}>
              {sync.online ? 'Waiting to sync' : 'Offline · saved on phone'}{sync.pending ? ` (${sync.pending})` : ''}
            </Text>
          )}
          <Press label="Open menu" onPress={() => setMenu(true)} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: onDiary ? theme.card : colors.card }}>
            <Ionicons name="menu" size={24} color={onDiary ? theme.ink : colors.ink} />
          </Press>
        </View>
        {tab === 'home' && <HomeScreen todos={todos} moods={moods} askMood={() => setAskMood(true)} goTodo={() => setTab('todo')} goDiary={() => setTab('diary')} />}
        {tab === 'todo' && <TodoScreen todos={todos} />}
        {tab === 'routines' && <RoutineScreen todos={todos} />}
        {tab === 'diary' && (dek
          ? <DiaryScreen userId={userId} dek={dek} theme={theme} moods={moods} onLock={lock} holdLock={holdLock} onEditing={setWriting} />
          : <LockScreen userId={userId} theme={theme} onUnlock={setDek} />)}
        {tab === 'settings' && <SettingsScreen userId={userId} email={session.user.email ?? ''} dek={dek} themeId={theme.id}
          moods={moods} onTheme={changeTheme} onLock={lock} onSignOut={signOut} goDiary={() => setTab('diary')} />}
        {!writing && <TabBar active={tab} onChange={setTab} bottom={insets.bottom} />}
      </View>
    </DrawerShell>
    {askMood && !tour && (
      <MoodSheet date={moods.day} current={moods.byDate.get(moods.day)}
        onPick={(m) => { moods.set(moods.day, m).catch((e) => Alert.alert('Not saved', (e as Error).message)); }}
        onSkip={() => moods.skipToday()} onClose={() => setAskMood(false)} />
    )}
    {tour && !todos.loading && <Tour userId={userId} todos={todos} theme={theme} onUnlock={setDek} onDone={() => setTour(false)} />}
    </View>
  );
}
