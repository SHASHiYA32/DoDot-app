import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import type { todoStats } from '../lib/stats';
import { colors, fonts, themed } from '../theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const R = 46;
const C = 2 * Math.PI * R;

function Ring({ percent }: { percent: number }) {
  const v = useSharedValue(0);
  useEffect(() => { v.set(withTiming(percent / 100, { duration: 700, easing: Easing.bezier(0.23, 1, 0.32, 1) })); }, [percent, v]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - v.get()) }));
  return (
    <View style={s.ring}>
      <Svg width={112} height={112}>
        <Circle cx={56} cy={56} r={R} stroke="#FFFFFF26" strokeWidth={12} fill="none" />
        <AnimatedCircle cx={56} cy={56} r={R} stroke={colors.accent} strokeWidth={12} fill="none" strokeLinecap="round"
          strokeDasharray={`${C} ${C}`} animatedProps={props} rotation={-90} origin="56, 56" />
      </Svg>
      <Text style={s.percent}>{percent}%</Text>
    </View>
  );
}

export function StatCards({ stats }: { stats: ReturnType<typeof todoStats> }) {
  const max = Math.max(1, ...stats.week.map((d) => d.count));
  const cards = [
    { label: 'To do', value: stats.open, icon: 'ellipse-outline', color: colors.violet },
    { label: 'Done today', value: stats.today, icon: 'checkmark-done', color: colors.mint },
    { label: 'Day streak', value: stats.streak, icon: 'flame', color: colors.sun },
  ] as const;
  return (
    <View style={{ gap: 10 }}>
      <Animated.View entering={FadeInDown.duration(280)} style={s.hero}>
        <Ring percent={stats.percent} />
        <View style={{ flex: 1 }}>
          <Text style={s.heroTitle}>{stats.done} of {stats.total} done</Text>
          <View style={s.bars}>
            {stats.week.map((d, i) => (
              <View key={i} style={s.barCol} accessibilityLabel={`${d.label}: ${d.count} done`}>
                <View style={[s.bar, { height: 4 + (d.count / max) * 36, backgroundColor: i === 6 ? colors.accent : '#FFFFFF55' }]} />
                <Text style={s.barLabel}>{d.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </Animated.View>
      <View style={s.row}>
        {cards.map((c, i) => (
          <Animated.View key={c.label} entering={FadeInDown.delay(60 * (i + 1)).duration(280)} style={s.card}>
            <Ionicons name={c.icon} size={20} color={c.color} />
            <Text style={s.value}>{c.value}</Text>
            <Text style={s.label}>{c.label}</Text>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  hero: { flexDirection: 'row', gap: 18, alignItems: 'center', backgroundColor: colors.deep, overflow: 'hidden', borderRadius: 28, padding: 18 },
  ring: { alignItems: 'center', justifyContent: 'center' },
  percent: { position: 'absolute', color: '#fff', fontFamily: fonts.title, fontSize: 24 },
  heroTitle: { color: '#fff', fontFamily: fonts.bold, fontSize: 15, marginBottom: 10 },
  bars: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  barCol: { alignItems: 'center', gap: 5 },
  bar: { width: 10, borderRadius: 5 },
  barLabel: { color: '#B9B4CE', fontFamily: fonts.medium, fontSize: 10 },
  row: { flexDirection: 'row', gap: 10 },
  card: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 22, padding: 14, gap: 2 },
  value: { fontFamily: fonts.title, fontSize: 28, color: colors.ink },
  label: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.muted },
}));
