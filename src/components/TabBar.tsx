import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useEffect } from 'react';
import { colors, fonts, themed } from '../theme';

export const tabs = [
  { id: 'home', label: 'Today', icon: 'sunny' },
  { id: 'todo', label: 'Tasks', icon: 'checkmark-circle' },
  { id: 'diary', label: 'Diary', icon: 'book' },
  { id: 'settings', label: 'You', icon: 'person' },
] as const;
export type TabId = (typeof tabs)[number]['id'];

export function TabBar({ active, onChange, bottom }: { active: TabId | 'routines'; onChange: (t: TabId) => void; bottom: number }) {
  const [width, setWidth] = useState(0);
  const slot = width / tabs.length;
  const index = tabs.findIndex((t) => t.id === active);
  const x = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    x.set(reduced ? index * slot : withSpring(index * slot, { duration: 400, dampingRatio: 0.85 }));
  }, [index, slot, reduced, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View style={[styles.wrap, { bottom: Math.max(bottom, 12) }]}>
      <View style={styles.bar}>
        <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 && index >= 0 && <Animated.View style={[styles.pill, { width: slot }, pill]} />}
          {tabs.map((t) => {
            const on = t.id === active;
            return (
              <Pressable key={t.id} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label}
                onPress={() => { Haptics.selectionAsync(); onChange(t.id); }}>
                <Ionicons name={on ? t.icon : `${t.icon}-outline`} size={21} color={on ? '#fff' : colors.deepMuted} />
                <Text style={[styles.label, { color: on ? '#fff' : colors.deepMuted }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { position: 'absolute', left: 18, right: 18 },
  bar: { backgroundColor: colors.deep, borderRadius: 40, padding: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: '#FFFFFF24', boxShadow: '0px 12px 32px rgba(10,11,30,0.38)' },
  row: { flexDirection: 'row' },
  pill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: 34, backgroundColor: colors.accent },
  tab: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontFamily: fonts.bold, fontSize: 10.5 },
}));
