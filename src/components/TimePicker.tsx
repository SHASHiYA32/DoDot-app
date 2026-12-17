import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts, themed } from '../theme';
import { Press } from './ui';

const wrap = (m: number) => (m + 1440) % 1440;

function Part({ label, value, onStep, onType }: { label: string; value: string; onStep: (d: number) => void; onType: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <View style={s.part}>
      <Press label={`${label} up`} onPress={() => onStep(1)}><Ionicons name="chevron-up" size={22} color={colors.muted} /></Press>
      <TextInput accessibilityLabel={label} style={s.value} keyboardType="number-pad" maxLength={2} selectTextOnFocus
        value={typed ?? value} onFocus={() => setTyped(value)} onBlur={() => setTyped(null)}
        onChangeText={(t) => { const d = t.replace(/\D/g, ''); setTyped(d); if (d) onType(Number(d)); }} />
      <Press label={`${label} down`} onPress={() => onStep(-1)}><Ionicons name="chevron-down" size={22} color={colors.muted} /></Press>
    </View>
  );
}

/** `minute` is minutes after midnight. Tap a number to type it. */
export function TimePicker({ minute, onChange }: { minute: number; onChange: (m: number) => void }) {
  const h = Math.floor(minute / 60), m = minute % 60, pm = h >= 12;
  return (
    <View style={s.row}>
      <Part label="Hour" value={String(h % 12 || 12)} onStep={(d) => onChange(wrap(minute + d * 60))}
        onType={(n) => { if (n >= 1 && n <= 12) onChange(((n % 12) + (pm ? 12 : 0)) * 60 + m); }} />
      <Text style={s.colon}>:</Text>
      <Part label="Minute" value={String(m).padStart(2, '0')} onStep={(d) => onChange(h * 60 + ((m + d * 5 + 60) % 60))}
        onType={(n) => { if (n < 60) onChange(h * 60 + n); }} />
      <Press label="Switch AM or PM" style={s.ampm} onPress={() => onChange(wrap(minute + 720))}>
        <Text style={s.ampmText}>{pm ? 'PM' : 'AM'}</Text>
      </Press>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 22, padding: 8 },
  part: { alignItems: 'center' },
  value: { fontFamily: fonts.title, fontSize: 30, color: colors.ink, textAlign: 'center', width: 62, padding: 0 },
  colon: { fontFamily: fonts.title, fontSize: 28, color: colors.ink },
  ampm: { marginLeft: 10, backgroundColor: colors.solid, borderRadius: 18, minWidth: 58, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  ampmText: { color: colors.onSolid, fontFamily: fonts.bold },
}));
