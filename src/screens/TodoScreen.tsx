import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition, ZoomIn } from 'react-native-reanimated';
import { StatCards } from '../components/Stats';
import { Button, Field, Press, Title } from '../components/ui';
import { todoStats, type Todo } from '../lib/stats';
import { colors, fonts } from '../theme';
import type { Todos } from '../useTodos';

const priorities = [{ name: 'Low', color: colors.mint }, { name: 'Normal', color: colors.violet }, { name: 'High', color: colors.accent }];
const filters = ['Open', 'Done', 'All'] as const;

export function TodoScreen({ todos }: { todos: Todos }) {
  const [text, setText] = useState('');
  const [priority, setPriority] = useState(1);
  const [filter, setFilter] = useState<(typeof filters)[number]>('Open');
  const [busy, setBusy] = useState(false);
  const shown = todos.todos.filter((t) => filter === 'All' || t.done === (filter === 'Done'));

  const add = async () => {
    const title = text.trim();
    if (!title || busy) return;
    setBusy(true);
    if (await todos.add(title, priority)) setText('');
    setBusy(false);
  };
  const toggle = (t: Todo) => {
    if (t.done) Haptics.selectionAsync();
    else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    todos.toggle(t);
  };
  const remove = (t: Todo) => Alert.alert('Delete task?', t.title, [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => todos.remove(t.id) },
  ]);

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 14 }} keyboardShouldPersistTaps="handled">
      <Title>Tasks</Title>
      <StatCards stats={todoStats(todos.todos)} />
      <Field placeholder="What do you need to do?" value={text} onChangeText={setText} onSubmitEditing={add} maxLength={200} autoCapitalize="sentences" />
      <View style={s.row}>
        {priorities.map((p, i) => (
          <Press key={p.name} style={[s.chip, priority === i && { backgroundColor: p.color, borderColor: p.color }]} onPress={() => setPriority(i)}>
            <Text style={[s.chipText, priority === i && { color: '#fff' }]}>{p.name}</Text>
          </Press>
        ))}
        <Button title="Add" busy={busy} onPress={add} style={{ marginLeft: 'auto', minHeight: 44 }} />
      </View>
      <View style={s.row}>
        {filters.map((f) => (
          <Press key={f} style={[s.chip, filter === f && { backgroundColor: colors.ink, borderColor: colors.ink }]} onPress={() => setFilter(f)}>
            <Text style={[s.chipText, filter === f && { color: '#fff' }]}>{f}</Text>
          </Press>
        ))}
      </View>
      {todos.loading && <ActivityIndicator color={colors.ink} />}
      {!todos.loading && shown.length === 0 && <Text style={s.empty}>{filter === 'Done' ? 'No finished tasks yet.' : 'No tasks here. Add one above.'}</Text>}
      {shown.map((t) => (
        <Animated.View key={t.id} entering={FadeInDown.duration(220)} exiting={FadeOut.duration(150)} layout={LinearTransition.duration(220)} style={s.item}>
          <Press label={t.done ? 'Mark as not done' : 'Mark as done'} onPress={() => toggle(t)}
            style={[s.check, { borderColor: priorities[t.priority].color }, t.done && { backgroundColor: priorities[t.priority].color }]}>
            {t.done && <Animated.View entering={ZoomIn.springify()}><Ionicons name="checkmark" size={18} color="#fff" /></Animated.View>}
          </Press>
          <Text style={[s.title, t.done && s.done]}>{t.title}</Text>
          <Press label="Delete task" onPress={() => remove(t)}><Ionicons name="trash-outline" size={20} color={colors.muted} /></Press>
        </Animated.View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  chip: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  chipText: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
  empty: { fontFamily: fonts.body, color: colors.muted, textAlign: 'center', marginTop: 20 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: 20, padding: 16 },
  check: { width: 30, height: 30, borderRadius: 15, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.ink },
  done: { textDecorationLine: 'line-through', color: colors.muted },
});
