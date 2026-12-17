import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { lastDays, moodList, moodShare, streak, type MoodRow } from '../lib/mood';
import { dateKey } from '../lib/routine';
import { colors, fonts, themed } from '../theme';
import { Sheet } from './Sheet';
import { Press, Title } from './ui';

const FACE = '#2B2B44';

/** The five mood faces: coloured tile, two eyes, a mouth. */
export function MoodFace({ mood, size = 48 }: { mood: number; size?: number }) {
  const { color } = moodList[mood];
  const stroke = { stroke: FACE, strokeWidth: 6, strokeLinecap: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Rect width="100" height="100" rx="30" fill={color} />
      {mood === 0 ? (
        <G>
          <Rect x="18" y="34" width="28" height="18" rx="8" fill={FACE} />
          <Rect x="54" y="34" width="28" height="18" rx="8" fill={FACE} />
          <Path d="M46 42h8" {...stroke} />
          <Path d="M30 64q20 22 40 0" {...stroke} />
        </G>
      ) : (
        <G>
          <Circle cx="34" cy="42" r="6" fill={FACE} />
          <Circle cx="66" cy="42" r="6" fill={FACE} />
          {mood === 1 && <Path d="M32 62q18 16 36 0" {...stroke} />}
          {mood === 2 && <Path d="M36 66h28" {...stroke} />}
          {mood === 3 && <Path d="M34 72q16-14 32 0" {...stroke} />}
          {mood === 4 && (
            <G>
              <Path d="M34 74q16-14 32 0" {...stroke} />
              <Path d="M34 52q-6 12 0 16q6-4 0-16z" fill="#4FA3FF" />
              <Path d="M66 52q-6 12 0 16q6-4 0-16z" fill="#4FA3FF" />
            </G>
          )}
        </G>
      )}
    </Svg>
  );
}

/** Five faces in a row. Tap one to choose it. */
export function MoodRow5({ value, onPick, size = 56 }: { value?: number; onPick: (m: number) => void; size?: number }) {
  return (
    <View style={s.row}>
      {moodList.map((m, i) => (
        <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={m.name} accessibilityState={{ selected: value === m.id }} hitSlop={6}
          onPress={() => { Haptics.selectionAsync(); onPick(m.id); }} style={[s.face, value !== undefined && value !== m.id && { opacity: 0.4 }]}>
          <Animated.View entering={ZoomIn.delay(i * 40).springify().damping(14)}><MoodFace mood={m.id} size={size} /></Animated.View>
          <Text style={s.name}>{m.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Asks "How was your mood?" for a day. */
export function MoodSheet({ date, current, onPick, onClose, onSkip }: {
  date: string; current?: number; onPick: (m: number) => void; onClose: () => void; onSkip?: () => void;
}) {
  const today = date === dateKey(new Date());
  const label = today ? 'today' : new Date(date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <Sheet onClose={() => { onSkip?.(); onClose(); }}>
      <Title style={{ fontSize: 26 }}>How is your mood {label}?</Title>
      <Text style={s.hint}>One tap. You can change it later.</Text>
      <MoodRow5 value={current} size={52} onPick={(m) => { onPick(m); onClose(); }} />
      {onSkip && <Press onPress={() => { onSkip(); onClose(); }}><Text style={s.skip}>Not now</Text></Press>}
    </Sheet>
  );
}

const R = 44;
const C = 2 * Math.PI * R;

/** Last 7 days, streak and a donut of how the month has felt. */
export function MoodInsights({ rows, entryDays }: { rows: MoodRow[]; entryDays?: Set<string> }) {
  const share = moodShare(rows);
  const total = share.reduce((a, m) => a + m.count, 0);
  const days = new Map(rows.map((r) => [r.mood_date, r.mood]));
  let offset = 0;
  return (
    <Animated.View entering={FadeInDown.duration(260)} style={s.card}>
      <Text style={s.heading}>Mood insights</Text>
      <View style={s.stats}>
        <View style={s.stat}><Text style={s.big}>{rows.length}</Text><Text style={s.label}>Moods</Text></View>
        <View style={s.stat}><Text style={s.big}>{streak(new Set(rows.map((r) => r.mood_date)))}</Text><Text style={s.label}>Day streak</Text></View>
        {entryDays && <View style={s.stat}><Text style={s.big}>{streak(entryDays)}</Text><Text style={s.label}>Diary streak</Text></View>}
      </View>
      <View style={s.week}>
        {lastDays(7).map((d) => {
          const m = days.get(dateKey(d));
          return (
            <View key={dateKey(d)} style={{ alignItems: 'center', gap: 6 }} accessibilityLabel={`${d.toDateString()}: ${m === undefined ? 'no mood' : moodList[m].name}`}>
              {m === undefined ? <View style={s.empty} /> : <MoodFace mood={m} size={30} />}
              <Text style={s.label}>{d.toLocaleDateString(undefined, { weekday: 'narrow' })}</Text>
            </View>
          );
        })}
      </View>
      <Text style={s.heading}>Trends · 30 days</Text>
      {total === 0 ? <Text style={s.label}>Log a mood to see your trends.</Text> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          <Svg width={110} height={110} viewBox="0 0 110 110">
            <Circle cx="55" cy="55" r={R} stroke={colors.line} strokeWidth="14" fill="none" />
            {share.filter((m) => m.count).map((m) => {
              const len = (m.count / total) * C;
              const el = <Circle key={m.id} cx="55" cy="55" r={R} stroke={m.color} strokeWidth="14" fill="none" strokeDasharray={`${Math.max(len - 2, 0.1)} ${C}`} strokeDashoffset={-offset} rotation={-90} origin="55, 55" />;
              offset += len;
              return el;
            })}
          </Svg>
          <View style={{ flex: 1, gap: 7 }}>
            {share.map((m) => (
              <View key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <MoodFace mood={m.id} size={20} />
                <Text style={[s.legend, { flex: 1 }]}>{m.name}</Text>
                <Text style={s.legend}>{m.percent}%</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </Animated.View>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  face: { alignItems: 'center', gap: 6, flex: 1 },
  name: { fontFamily: fonts.semi, fontSize: 11.5, color: colors.muted },
  hint: { fontFamily: fonts.body, color: colors.muted },
  skip: { fontFamily: fonts.bold, color: colors.muted, textAlign: 'center', padding: 12 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 28, padding: 18, gap: 14 },
  heading: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, alignItems: 'center', backgroundColor: colors.paper, borderRadius: 18, paddingVertical: 12 },
  big: { fontFamily: fonts.title, fontSize: 24, color: colors.ink },
  label: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.muted },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  empty: { width: 30, height: 30, borderRadius: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line },
  legend: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
}));
