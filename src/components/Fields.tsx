import { StyleSheet, Switch, Text, View } from 'react-native';
import { colors, fonts, themed } from '../theme';
import { Press } from './ui';

const level = (name: string, key: 'mint' | 'violet' | 'hot') => ({ name, get color() { return colors[key]; } }); // read when used, so dark mode works
export const priorities = [level('Low', 'mint'), level('Normal', 'violet'), level('High', 'hot')];

export function Chip({ text, on, color = colors.solid, onPress, label }: { text: string; on: boolean; color?: string; onPress: () => void; label?: string }) {
  return (
    <Press label={label ?? text} onPress={onPress} style={[s.chip, on && { backgroundColor: color, borderColor: color }]}>
      <Text style={[s.chipText, on && { color: color === colors.solid ? colors.onSolid : '#fff' }]}>{text}</Text>
    </Press>
  );
}

export const PriorityPicker = ({ value, onChange }: { value: number; onChange: (p: number) => void }) => (
  <View style={s.wrap}>{priorities.map((p, i) => <Chip key={p.name} text={p.name} color={p.color} on={value === i} onPress={() => onChange(i)} />)}</View>
);

export function Toggle({ text, value, onChange }: { text: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={s.toggle}>
      <Text style={s.label}>{text}</Text>
      <Switch accessibilityLabel={text} value={value} onValueChange={onChange} trackColor={{ true: colors.mint }} />
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, minWidth: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
  toggle: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  label: { flex: 1, fontFamily: fonts.medium, color: colors.ink },
}));
