import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatCards } from '../components/Stats';
import { TodoRow } from '../components/TodoRow';
import { TodoSheet } from '../components/TodoSheet';
import { Press, Title } from '../components/ui';
import { clock, dateKey } from '../lib/routine';
import { todoStats, type Todo } from '../lib/stats';
import { colors, fonts, themed } from '../theme';
import type { Todos } from '../useTodos';

const newest = (a: Todo, b: Todo) => (b.completed_at ?? '').localeCompare(a.completed_at ?? '');

export function TodoScreen({ todos }: { todos: Todos }) {
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState<Todo | 'new' | null>(null);
  const [deleted, setDeleted] = useState<Todo | null>(null);
  const [showEarlier, setShowEarlier] = useState(false);

  // Open tasks on top; today's finished ones stay at the bottom; older ones are folded away.
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const open = todos.todos.filter((t) => !t.done).sort((a, b) => (a.due_at ?? '9').localeCompare(b.due_at ?? '9'));
  const done = todos.todos.filter((t) => t.done).sort(newest);
  const today = done.filter((t) => t.completed_at && Date.parse(t.completed_at) >= startOfToday);
  const earlier = done.filter((t) => !today.includes(t));

  useEffect(() => {
    if (!deleted) return;
    const timer = setTimeout(() => setDeleted(null), 5000);
    return () => clearTimeout(timer);
  }, [deleted]);

  const toggle = (t: Todo) => {
    if (t.done) Haptics.selectionAsync();
    else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    todos.toggle(t);
  };
  const remove = async (t: Todo) => {
    if (await todos.remove(t)) setDeleted(t);
  };
  const slot = (t: Todo) => {
    if (!t.due_at) return '';
    const at = new Date(t.due_at);
    const routine = todos.routines.find((r) => r.id === t.routine_id);
    if (routine) return `${clock(routine.start_minute)} – ${clock(routine.end_minute)}`;
    const day = dateKey(at) === dateKey(new Date()) ? '' : `${at.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, `;
    return day + clock(at.getHours() * 60 + at.getMinutes());
  };
  const row = (t: Todo) => <TodoRow key={t.id} slot={slot(t)} todo={t} onToggle={() => toggle(t)} onEdit={() => setEditing(t)} onDelete={() => remove(t)} />;
  const fabBottom = Math.max(insets.bottom, 12) + 82; // just above the pill tab bar

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: fabBottom + 90, gap: 12 }}>
        <Title>Tasks</Title>
        <StatCards stats={todoStats(todos.todos)} />
        <Text style={s.hint}>Swipe right to edit, left to delete.</Text>
        {todos.loading && <ActivityIndicator color={colors.ink} />}
        {!todos.loading && open.length === 0 && <Text style={s.empty}>{today.length ? 'All done. Nice work!' : 'No tasks yet. Tap + to add one.'}</Text>}
        {open.map(row)}
        {today.length > 0 && (
          <Animated.View layout={LinearTransition.duration(220)}><Text style={s.section}>Done today · {today.length}</Text></Animated.View>
        )}
        {today.map(row)}
        {earlier.length > 0 && (
          <Press onPress={() => setShowEarlier(!showEarlier)}>
            <Text style={s.section}>Done earlier · {earlier.length}  {showEarlier ? '▴' : '▾'}</Text>
          </Press>
        )}
        {showEarlier && earlier.slice(0, 50).map(row)}
      </ScrollView>

      {deleted && (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutDown.duration(150)} style={[s.toast, { bottom: fabBottom }]}>
          <Text numberOfLines={1} style={s.toastText}>Task deleted</Text>
          <Press onPress={() => { todos.restore(deleted); setDeleted(null); }}><Text style={s.undo}>Undo</Text></Press>
        </Animated.View>
      )}
      <Press label="Add task" onPress={() => setEditing('new')} style={[s.fab, { bottom: fabBottom }]}>
        <Ionicons name="add" size={32} color="#fff" />
      </Press>

      {editing && (
        <TodoSheet todo={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onSave={(input) => (editing === 'new' ? todos.add(input) : todos.update(editing, input))}
          onDelete={() => { if (editing !== 'new') remove(editing); }} />
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  hint: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  empty: { fontFamily: fonts.body, color: colors.muted, textAlign: 'center', marginVertical: 14 },
  section: { fontFamily: fonts.bold, color: colors.muted, marginTop: 8, paddingVertical: 6 },
  fab: { position: 'absolute', right: 22, width: 62, height: 62, borderRadius: 31, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 10px 26px rgba(110,86,255,0.5)' },
  toast: { position: 'absolute', left: 20, right: 100, minHeight: 62, borderRadius: 31, backgroundColor: colors.deep, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 22, gap: 12 },
  toastText: { flex: 1, color: '#fff', fontFamily: fonts.medium },
  undo: { color: colors.sun, fontFamily: fonts.bold, fontSize: 15 },
}));
