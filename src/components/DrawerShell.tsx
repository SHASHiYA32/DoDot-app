// The current page shrinks and slides back to the left; the menu appears on the right.
import { Ionicons } from '@expo/vector-icons';
import { useEffect, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, themed } from '../theme';
import { Press } from './ui';

export type MenuItem = { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void };

export function DrawerShell({ open, onClose, items, children }: { open: boolean; onClose: () => void; items: MenuItem[]; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const p = useSharedValue(0);

  useEffect(() => {
    const to = open ? 1 : 0;
    p.set(reduced ? withTiming(to, { duration: 150 }) : withSpring(to, { duration: 380, dampingRatio: 0.85 }));
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [open, reduced, onClose, p]);

  const page = useAnimatedStyle(() => ({
    transform: [{ translateX: -width * 0.58 * p.get() }, { scale: interpolate(p.get(), [0, 1], [1, 0.8]) }],
    borderRadius: 36 * p.get(),
  }));
  const menu = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateX: 40 * (1 - p.get()) }] }));

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.menu, { paddingTop: insets.top + 40, width: width * 0.6 }, menu]} pointerEvents={open ? 'auto' : 'none'} aria-hidden={!open}>
        <Text style={styles.brand}>DoDot<Text style={{ color: colors.accent }}>.</Text></Text>
        {items.map((m) => (
          <Press key={m.label} style={styles.item} onPress={() => { onClose(); m.onPress(); }}>
            <Ionicons name={m.icon} size={20} color="#fff" />
            <Text style={styles.itemText}>{m.label}</Text>
          </Press>
        ))}
      </Animated.View>
      <Animated.View style={[styles.page, page]}>
        {children}
        {open && <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close menu" />}
      </Animated.View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.deep },
  menu: { position: 'absolute', right: 0, top: 0, bottom: 0, paddingHorizontal: 18, gap: 6 },
  brand: { color: '#fff', fontFamily: fonts.title, fontSize: 30, marginBottom: 24 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 50 },
  itemText: { color: '#fff', fontFamily: fonts.medium, fontSize: 16, flexShrink: 1 },
  page: { flex: 1, backgroundColor: colors.paper, overflow: 'hidden' },
}));
