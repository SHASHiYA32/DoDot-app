// Our own alert windows. Same call shape as React Native's Alert.alert.
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useId, useSyncExternalStore } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { colors, fonts, themed } from '../theme';
import { Press } from './ui';

type Choice = { text: string; style?: 'cancel' | 'destructive' | 'default'; onPress?: () => void };
type Dialog = { title: string; message?: string; buttons: Choice[] };

let state: { queue: Dialog[]; hosts: string[] } = { queue: [], hosts: [] };
const listeners = new Set<() => void>();
const set = (next: typeof state) => { state = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export const Alert = {
  alert(title: string, message?: string, buttons?: Choice[]) {
    set({ ...state, queue: [...state.queue, { title, message, buttons: buttons ?? [{ text: 'OK' }] }] });
  },
};

const choose = (choice?: Choice) => {
  set({ ...state, queue: state.queue.slice(1) });
  choice?.onPress?.();
};

/** Put one at the app root and one inside every Modal; only the newest one draws. */
export function DialogHost() {
  const id = useId();
  const { queue, hosts } = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => {
    set({ ...state, hosts: [...state.hosts, id] });
    return () => set({ ...state, hosts: state.hosts.filter((h) => h !== id) });
  }, [id]);
  const dialog = hosts[hosts.length - 1] === id ? queue[0] : undefined;
  if (!dialog) return null;

  const dismiss = () => choose(dialog.buttons.find((b) => b.style === 'cancel'));
  const danger = dialog.buttons.some((b) => b.style === 'destructive');
  const color = danger ? colors.danger : colors.violet;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={dismiss}>
      <Animated.View entering={FadeIn.duration(150)} style={s.shade}>
        <Animated.View entering={ZoomIn.duration(200)} style={s.card} accessibilityViewIsModal accessibilityRole="alert">
          <View style={[s.icon, { backgroundColor: `${color}1A` }]}><Ionicons name={danger ? 'warning' : 'sparkles'} size={28} color={color} /></View>
          <Text style={s.title}>{dialog.title}</Text>
          {!!dialog.message && <Text style={s.message}>{dialog.message}</Text>}
          <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 8 }}>
            {[...dialog.buttons].sort((a, b) => Number(a.style === 'cancel') - Number(b.style === 'cancel')).map((b) => {
              const quiet = b.style === 'cancel';
              return (
                <Press key={b.text} onPress={() => choose(b)}
                  style={[s.button, { backgroundColor: quiet ? colors.paper : b.style === 'destructive' ? colors.danger : colors.solid }]}>
                  <Text style={{ fontFamily: fonts.bold, fontSize: 15, color: quiet ? colors.ink : b.style === 'destructive' ? '#fff' : colors.onSolid }}>{b.text}</Text>
                </Press>
              );
            })}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const s = themed(() => StyleSheet.create({
  shade: { flex: 1, backgroundColor: '#17132A99', justifyContent: 'center', padding: 28 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 32, padding: 24, alignItems: 'center', gap: 8 },
  icon: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  title: { fontFamily: fonts.title, fontSize: 22, color: colors.ink, textAlign: 'center' },
  message: { fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: 'center' },
  button: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
}));
