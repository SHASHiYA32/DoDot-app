// Shown on first launch and after each update. Task, routine and diary lock must exist to finish.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getStatus, subscribeStatus } from '../lib/store';
import * as vault from '../lib/vault';
import { LockScreen } from '../screens/LockScreen';
import { colors, fonts, type DiaryTheme, themed } from '../theme';
import type { Todos } from '../useTodos';
import { RoutineSheet } from './RoutineSheet';
import { TodoSheet } from './TodoSheet';
import { Button, Press, Title } from './ui';

const stamp = () => `${Constants.expoConfig?.version ?? '1'}:${Updates.updateId ?? 'embedded'}`;
const tourKey = (u: string) => `dodot.tour.${u}`;
export const tourNeeded = async (userId: string) => (await AsyncStorage.getItem(tourKey(userId))) !== stamp();

/** A looping demo: `x` slides a row, or `scale` pulses an icon. */
function Demo({ kind }: { kind: 'swipe' | 'menu' | 'hello' }) {
  const t = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!reduced) {
      t.set(withRepeat(withSequence(withDelay(400, withTiming(1, { duration: 500 })), withDelay(500, withTiming(0, { duration: 400 })),
        withDelay(200, withTiming(-1, { duration: 500 })), withDelay(500, withTiming(0, { duration: 400 }))), -1));
    }
    return () => cancelAnimation(t);
  }, [reduced, t]);
  const move = useAnimatedStyle(() => ({
    transform: kind === 'swipe' ? [{ translateX: 80 * t.get() }]
      : kind === 'menu' ? [{ translateX: -60 * Math.abs(t.get()) }, { scale: 1 - 0.2 * Math.abs(t.get()) }]
        : [{ translateY: -10 * Math.abs(t.get()) }, { rotate: `${8 * t.get()}deg` }],
  }));
  if (kind === 'hello') return <Animated.View style={[s.badge, move]}><Ionicons name="sparkles" size={54} color="#fff" /></Animated.View>;
  if (kind === 'menu') return (
    <View style={s.stage}>
      <View style={{ position: 'absolute', right: 16, gap: 10 }}>{[50, 36, 44].map((w) => <View key={w} style={[s.line, { width: w, backgroundColor: '#fff' }]} />)}</View>
      <Animated.View style={[s.page, move]}><Ionicons name="menu" size={22} color={colors.ink} /><View style={[s.line, { width: 90 }]} /><View style={[s.line, { width: 60 }]} /></Animated.View>
    </View>
  );
  return (
    <View style={s.stage}>
      <View style={s.under}>
        <View style={{ alignItems: 'center' }}><Ionicons name="create" size={22} color="#fff" /><Text style={s.tiny}>Edit</Text></View>
        <View style={{ alignItems: 'center' }}><Ionicons name="trash" size={22} color="#fff" /><Text style={s.tiny}>Delete</Text></View>
      </View>
      <Animated.View style={[s.row, move]}><View style={s.circle} /><View style={[s.line, { width: 110 }]} /></Animated.View>
    </View>
  );
}

export function Tour({ userId, todos, theme, onUnlock, onDone }: {
  userId: string; todos: Todos; theme: DiaryTheme; onUnlock: (dek: Uint8Array) => void; onDone: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { online } = useSyncExternalStore(subscribeStatus, getStatus, getStatus);
  const [step, setStep] = useState(0);
  const [sheet, setSheet] = useState<'task' | 'routine' | null>(null);
  const [hasLock, setHasLock] = useState(false);
  const [locking, setLocking] = useState(false);
  useEffect(() => { vault.fetchVault(userId).then((v) => setHasLock(Boolean(v))).catch(() => {}); }, [userId, online]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setStep((n) => Math.max(0, n - 1)); setLocking(false); return true; });
    return () => sub.remove();
  }, []);

  const steps = [
    { title: 'Welcome to DoDot', text: 'Your day and your diary in one place. Let us show you around.', art: <Demo kind="hello" />, ok: true },
    { title: 'Swipe your tasks', text: 'Swipe right to edit. Swipe left to delete. Finished tasks stay at the bottom, ready to recover.', art: <Demo kind="swipe" />, ok: true },
    { title: 'The side menu', text: 'Tap ☰ for Routines, themes, security and this tour. It all works offline and syncs later.', art: <Demo kind="menu" />, ok: true },
    { title: 'Add your first task', text: 'Give it a time and DoDot will remind you.', icon: 'checkmark-circle' as const, ok: todos.todos.length > 0, action: 'Add a task', run: () => setSheet('task') },
    { title: 'Build a routine', text: 'Things you do again and again, with a time slot.', icon: 'repeat' as const, ok: todos.routines.length > 0, action: 'Add a routine', run: () => setSheet('routine') },
    { title: 'Lock your diary', text: online || hasLock ? 'Choose a PIN or password only you know.' : 'You are offline. You can set the diary lock later.', icon: 'lock-closed' as const, ok: hasLock || !online, action: 'Set up diary', run: () => setLocking(true) },
    { title: 'You are ready', text: 'Have a good day.', art: <Demo kind="hello" />, ok: true },
  ];
  const now = steps[step];
  const last = step === steps.length - 1;
  const next = async () => {
    if (!last) return setStep(step + 1);
    await AsyncStorage.setItem(tourKey(userId), stamp());
    onDone();
  };

  return (
    <View style={[s.root, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <View style={s.dots} accessibilityLabel={`Step ${step + 1} of ${steps.length}`}>
        {steps.map((_, i) => <View key={i} style={[s.dot, i <= step && { backgroundColor: colors.accent }, i === step && { width: 26 }]} />)}
      </View>
      {locking ? (
        <View style={{ flex: 1, marginHorizontal: -24 }}>
          <LockScreen userId={userId} theme={theme} onUnlock={(dek) => { onUnlock(dek); setHasLock(true); setLocking(false); }} />
          <Press onPress={() => setLocking(false)}><Text style={[s.back, { color: colors.muted }]}>Close</Text></Press>
        </View>
      ) : (
        <Animated.View key={step} entering={FadeInRight.duration(280)} style={s.body}>
          {now.art ?? <View style={s.badge}><Ionicons name={now.icon!} size={54} color="#fff" /></View>}
          <Title style={{ textAlign: 'center' }}>{now.title}</Title>
          <Text style={s.text}>{now.text}</Text>
          {now.action && (now.ok && (step !== 5 || hasLock)
            ? <View style={s.done}><Ionicons name="checkmark-circle" size={22} color={colors.mint} /><Text style={s.doneText}>Done</Text></View>
            : (step !== 5 || online) && <Button title={now.action} color={colors.accent} onPress={now.run!} style={{ alignSelf: 'stretch' }} />)}
        </Animated.View>
      )}
      {!locking && (
        <View style={{ gap: 6 }}>
          <Button title={last ? 'Start using DoDot' : now.ok ? 'Next' : 'Finish this step to continue'} onPress={() => { if (now.ok) next(); }}
            color={now.ok ? colors.solid : colors.line} textColor={now.ok ? colors.onSolid : colors.muted} style={{ opacity: 1 }} />
          {step > 0 && <Press onPress={() => setStep(step - 1)}><Text style={s.back}>Back</Text></Press>}
        </View>
      )}
      {sheet === 'task' && <TodoSheet todo={null} onClose={() => setSheet(null)} onSave={todos.add} onDelete={() => {}} />}
      {sheet === 'routine' && <RoutineSheet routine={null} onClose={() => setSheet(null)} onSave={(i) => todos.saveRoutine(null, i)} onDelete={() => {}} />}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.paper, paddingHorizontal: 24 },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  badge: { width: 120, height: 120, borderRadius: 60, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 23, color: colors.muted, textAlign: 'center' },
  done: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  doneText: { fontFamily: fonts.bold, color: colors.ink },
  back: { fontFamily: fonts.bold, color: colors.muted, textAlign: 'center', padding: 10 },
  stage: { alignSelf: 'stretch', height: 150, borderRadius: 28, backgroundColor: colors.deep, justifyContent: 'center', overflow: 'hidden', paddingHorizontal: 20 },
  under: { position: 'absolute', left: 36, right: 36, flexDirection: 'row', justifyContent: 'space-between' },
  tiny: { color: '#fff', fontFamily: fonts.bold, fontSize: 11 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: 20, padding: 20 },
  circle: { width: 26, height: 26, borderRadius: 13, borderWidth: 2.5, borderColor: colors.violet },
  line: { height: 9, borderRadius: 5, backgroundColor: colors.line },
  page: { width: 150, height: 120, borderRadius: 18, backgroundColor: colors.paper, padding: 14, gap: 12, alignSelf: 'center' },
}));
