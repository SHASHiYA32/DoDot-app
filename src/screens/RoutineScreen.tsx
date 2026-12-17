import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { priorities } from '../components/Fields';
import { RoutineSheet } from '../components/RoutineSheet';
import { Button, Press, Title } from '../components/ui';
import { clock, type Routine } from '../lib/routine';
import { colors, fonts, themed } from '../theme';
import type { Todos } from '../useTodos';

export function RoutineScreen({ todos }: { todos: Todos }) {
  const [editing, setEditing] = useState<Routine | 'new' | null>(null);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60, gap: 12 }}>
        <Title>Routines</Title>
        <Text style={s.muted}>Set it once. It appears in your tasks on the days you choose.</Text>
        <Button title="New routine" color={colors.accent} onPress={() => setEditing('new')} />
        {todos.routines.length === 0 && <Text style={[s.muted, { textAlign: 'center', marginTop: 24 }]}>No routines yet.</Text>}
        {todos.routines.map((r, i) => (
          <Animated.View key={r.id} entering={FadeInDown.delay(Math.min(i, 6) * 50).duration(220)} layout={LinearTransition}>
            <Press label={`Edit routine ${r.title}`} onPress={() => setEditing(r)} style={[s.card, !r.active && { opacity: 0.55 }]}>
              <View style={[s.stripe, { backgroundColor: priorities[r.priority].color }]} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.time}>{clock(r.start_minute)} – {clock(r.end_minute)}</Text>
                <Text style={s.title}>{r.title}</Text>
                <Text style={s.muted}>{!r.active ? 'Paused' : r.days.length === 7 ? 'Every day' : r.days.map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(' · ')}</Text>
              </View>
              {r.remind && <Ionicons name={r.alarm ? 'alarm' : 'notifications'} size={20} color={colors.muted} />}
            </Press>
          </Animated.View>
        ))}
      </ScrollView>
      {editing && (
        <RoutineSheet routine={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onSave={(input) => todos.saveRoutine(editing === 'new' ? null : editing, input)}
          onDelete={() => { if (editing !== 'new') todos.removeRoutine(editing); }} />
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  muted: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 22, padding: 16 },
  stripe: { width: 5, alignSelf: 'stretch', borderRadius: 3 },
  time: { fontFamily: fonts.bold, fontSize: 12, color: colors.violet },
  title: { fontFamily: fonts.title, fontSize: 19, color: colors.ink },
}));
