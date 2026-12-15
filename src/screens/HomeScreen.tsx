import { ScrollView, Text, View } from 'react-native';
import { StatCards } from '../components/Stats';
import { Button, Title } from '../components/ui';
import { todoStats } from '../lib/stats';
import { colors, fonts } from '../theme';
import type { Todos } from '../useTodos';

export function HomeScreen({ todos, goTodo, goDiary }: { todos: Todos; goTodo: () => void; goDiary: () => void }) {
  const now = new Date();
  const hello = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const next = todos.todos.filter((t) => !t.done).sort((a, b) => (a.due_at ?? '9').localeCompare(b.due_at ?? '9') || b.priority - a.priority).slice(0, 3);
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 14 }}>
      <View>
        <Text style={{ fontFamily: fonts.medium, color: colors.muted }}>{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
        <Title>{hello}</Title>
      </View>
      <StatCards stats={todoStats(todos.todos)} />
      <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: 18, gap: 10 }}>
        <Text style={{ fontFamily: fonts.bold, color: colors.ink, fontSize: 16 }}>Up next</Text>
        {next.length === 0 && <Text style={{ fontFamily: fonts.body, color: colors.muted }}>Nothing waiting. Add a task to plan your day.</Text>}
        {next.map((t) => <Text key={t.id} style={{ fontFamily: fonts.medium, color: colors.ink }}>•  {t.title}</Text>)}
        <Button title="Open tasks" onPress={goTodo} />
      </View>
      <Button title="Write in your diary" color={colors.accent} onPress={goDiary} />
    </ScrollView>
  );
}
