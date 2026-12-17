import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { monthGrid, moodList } from '../lib/mood';
import { dateKey } from '../lib/routine';
import { fonts, themed, type DiaryTheme } from '../theme';
import { Press } from './ui';

const names = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** Month calendar. A dot marks a day with entries; the day takes the colour of its mood. */
export function Calendar({ theme, selected, onSelect, entryDays, moods }: {
  theme: DiaryTheme; selected: string; onSelect: (date: string) => void; entryDays: Set<string>; moods: Map<string, number>;
}) {
  const start = new Date(selected + 'T12:00:00');
  const [view, setView] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const grid = useMemo(() => monthGrid(view.y, view.m), [view]);
  const today = dateKey(new Date());
  const go = (n: number) => setView(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const title = new Date(view.y, view.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return (
    <View style={[s.box, { backgroundColor: theme.card, borderColor: theme.line }]}>
      <View style={s.head}>
        <Press label="Previous month" onPress={() => go(-1)} style={s.arrow}><Ionicons name="chevron-back" size={20} color={theme.ink} /></Press>
        <Text style={[s.month, { color: theme.ink }]} accessibilityRole="header">{title}</Text>
        <Press label="Next month" onPress={() => go(1)} style={s.arrow}><Ionicons name="chevron-forward" size={20} color={theme.ink} /></Press>
      </View>
      <View style={s.week}>{names.map((n, i) => <Text key={i} style={[s.dow, { color: theme.muted }]}>{n}</Text>)}</View>
      {grid.map((row, r) => (
        <View key={r} style={s.week}>
          {row.map((d, c) => {
            if (!d) return <View key={c} style={s.cell} />;
            const mood = moods.get(d);
            const on = d === selected;
            const tint = mood === undefined ? undefined : moodList[mood].color;
            return (
              <View key={c} style={s.cell}>
                <Press label={`${d}${entryDays.has(d) ? ', has entries' : ''}`} onPress={() => onSelect(d)}
                  style={[s.day, tint && { backgroundColor: tint + '55' }, d === today && { borderColor: theme.accent, borderWidth: 1.5 }, on && { backgroundColor: theme.accent, borderColor: theme.accent }]}>
                  <Text style={[s.num, { color: on ? '#fff' : theme.ink }]}>{Number(d.slice(8))}</Text>
                  {entryDays.has(d) && <View style={[s.dot, { backgroundColor: on ? '#fff' : theme.accent }]} />}
                </Press>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  box: { borderRadius: 28, borderWidth: 1, padding: 14, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  month: { flex: 1, textAlign: 'center', fontFamily: fonts.title, fontSize: 18, letterSpacing: -0.3 },
  week: { flexDirection: 'row' },
  dow: { flex: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: 12, paddingBottom: 4 },
  cell: { flex: 1, aspectRatio: 1, padding: 2 },
  day: { flex: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 0 },
  num: { fontFamily: fonts.semi, fontSize: 14 },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
}));
