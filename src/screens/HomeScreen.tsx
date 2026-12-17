import { ScrollView, Text, View } from 'react-native';
import { StatCards } from '../components/Stats';
import { MoodFace, MoodInsights, MoodRow5 } from '../components/Mood';
import { Button, Press, Title } from '../components/ui';
import { moodList } from '../lib/mood';
import type { Moods } from '../useMoods';
import { todoStats } from '../lib/stats';
import { colors, fonts } from '../theme';
import type { Todos } from '../useTodos';

export function HomeScreen({ todos, moods, askMood, goTodo, goDiary }: { todos: Todos; moods: Moods; askMood: () => void; goTodo: () => void; goDiary: () => void }) {
  const now = new Date();
  const hello = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const next = todos.todos.filter((t) => !t.done).sort((a, b) => (a.due_at ?? '9').localeCompare(b.due_at ?? '9') || b.priority - a.priority).slice(0, 3);
  const todayMood = moods.byDate.get(moods.day);
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 14 }}>
      <View>
        <Text style={{ fontFamily: fonts.medium, color: colors.muted }}>{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
        <Title>{hello}</Title>
      </View>
      <View style={{ backgroundColor: colors.card, borderRadius: 28, padding: 18, gap: 12, borderWidth: 0.5, borderColor: colors.line }}>
        {todayMood === undefined ? (
          <>
            <Text style={{ fontFamily: fonts.bold, color: colors.ink, fontSize: 16 }}>How was your mood today?</Text>
            <MoodRow5 size={46} onPick={(m) => moods.set(moods.day, m).catch(() => {})} />
          </>
        ) : (
          <Press label="Change today's mood" onPress={askMood} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <MoodFace mood={todayMood} size={52} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.bold, color: colors.ink, fontSize: 16 }}>Feeling {moodList[todayMood].name.toLowerCase()} today</Text>
              <Text style={{ fontFamily: fonts.body, color: colors.muted }}>Tap to change</Text>
            </View>
          </Press>
        )}
      </View>
      <StatCards stats={todoStats(todos.todos)} />
      <View style={{ backgroundColor: colors.card, borderRadius: 24, padding: 18, gap: 10 }}>
        <Text style={{ fontFamily: fonts.bold, color: colors.ink, fontSize: 16 }}>Up next</Text>
        {next.length === 0 && <Text style={{ fontFamily: fonts.body, color: colors.muted }}>Nothing waiting. Add a task to plan your day.</Text>}
        {next.map((t) => <Text key={t.id} style={{ fontFamily: fonts.medium, color: colors.ink }}>•  {t.title}</Text>)}
        <Button title="Open tasks" onPress={goTodo} />
      </View>
      <MoodInsights rows={moods.rows} />
      <Button title="Write in your diary" color={colors.accent} textColor="#fff" onPress={goDiary} />
    </ScrollView>
  );
}
