import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ReanimatedSwipeable, { SwipeDirection, type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { FadeInDown, FadeOut, LinearTransition, ZoomIn } from 'react-native-reanimated';
import type { Todo } from '../lib/stats';
import { colors, fonts, themed } from '../theme';
import { priorities } from './Fields';
import { Press } from './ui';

const Action = ({ icon, text, color, end }: { icon: keyof typeof Ionicons.glyphMap; text: string; color: string; end?: boolean }) => (
  <View style={[s.action, { backgroundColor: color, alignItems: end ? 'flex-end' : 'flex-start' }]}>
    <Ionicons name={icon} size={22} color="#fff" />
    <Text style={s.actionText}>{text}</Text>
  </View>
);

/** Swipe right = edit, swipe left = delete, tap = details, circle = done / recover. */
export function TodoRow({ todo, slot, onToggle, onEdit, onDelete }: { todo: Todo; slot: string; onToggle: () => void; onEdit: () => void; onDelete: () => void }) {
  const swipe = useRef<SwipeableMethods>(null);
  const color = priorities[todo.priority].color;
  const downX = useRef(0); // lets us tell a tap from the end of a swipe
  return (
    <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOut.duration(150)} layout={LinearTransition.duration(220)}>
      <ReanimatedSwipeable
        ref={swipe} friction={1.6} leftThreshold={80} rightThreshold={80} overshootLeft={false} overshootRight={false}
        containerStyle={s.container}
        renderLeftActions={() => <Action icon="create-outline" text="Edit" color={colors.violet} />}
        renderRightActions={() => <Action icon="trash-outline" text="Delete" color={colors.danger} end />}
        onSwipeableWillOpen={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
        onSwipeableOpen={(direction) => {
          if (direction === SwipeDirection.RIGHT) { swipe.current?.close(); onEdit(); } else onDelete();
        }}>
        <View style={s.row}>
          <Press label={todo.done ? `Recover ${todo.title}` : `Mark ${todo.title} as done`} onPress={onToggle}
            style={[s.check, { borderColor: color }, todo.done && { backgroundColor: color }]}>
            {todo.done && <Animated.View entering={ZoomIn.springify()}><Ionicons name="checkmark" size={18} color="#fff" /></Animated.View>}
          </Press>
          <Pressable style={{ flex: 1, gap: 2 }}
            onPressIn={(e) => { downX.current = e.nativeEvent.pageX; }}
            onPress={(e) => { if (Math.abs((e.nativeEvent.pageX ?? downX.current) - downX.current) < 10) onEdit(); }} accessibilityLabel={`Details of ${todo.title}`}
            accessibilityActions={[{ name: 'delete', label: 'Delete' }]} onAccessibilityAction={onDelete}>
            <Text style={[s.title, todo.done && s.done]}>{todo.title}</Text>
            {!!slot && <Text style={[s.slot, todo.done && s.done]}>{todo.routine_id ? '↻ ' : ''}{slot}</Text>}
            {!!todo.details && <Text numberOfLines={1} style={[s.details, todo.done && s.done]}>{todo.details}</Text>}
          </Pressable>
          {todo.done && <Press label={`Undo ${todo.title}`} onPress={onToggle}><Ionicons name="arrow-undo" size={20} color={colors.muted} /></Press>}
        </View>
      </ReanimatedSwipeable>
    </Animated.View>
  );
}

const s = themed(() => StyleSheet.create({
  container: { borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, backgroundColor: colors.card, padding: 16, minHeight: 66 },
  check: { width: 30, height: 30, borderRadius: 15, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.medium, fontSize: 15, color: colors.ink },
  slot: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.violet },
  details: { fontFamily: fonts.body, fontSize: 12.5, color: colors.muted },
  done: { textDecorationLine: 'line-through', color: colors.muted },
  action: { flex: 1, justifyContent: 'center', paddingHorizontal: 22, gap: 2 },
  actionText: { color: '#fff', fontFamily: fonts.bold, fontSize: 12 },
}));
