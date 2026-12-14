// Bottom sheet used to add a task, or to edit it and its details.
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Todo } from '../lib/stats';
import { colors, fonts } from '../theme';
import { Button, Field, Press, Title } from './ui';

export const priorities = [{ name: 'Low', color: colors.mint }, { name: 'Normal', color: colors.violet }, { name: 'High', color: colors.accent }];
export type TodoInput = { title: string; details: string; priority: number };

export function TodoSheet({ todo, onSave, onDelete, onClose }: {
  todo: Todo | null; // null = new task
  onSave: (input: TodoInput) => Promise<boolean>; onDelete: () => void; onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState(todo?.title ?? '');
  const [details, setDetails] = useState(todo?.details ?? '');
  const [priority, setPriority] = useState(todo?.priority ?? 1);
  const [busy, setBusy] = useState(false);
  const dirty = title !== (todo?.title ?? '') || details !== (todo?.details ?? '') || priority !== (todo?.priority ?? 1);

  const close = () => {
    if (busy) return;
    if (!dirty) return onClose();
    Alert.alert('Discard changes?', undefined, [
      { text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: onClose },
    ]);
  };
  const save = async () => {
    if (!title.trim()) return Alert.alert('Give the task a name first.');
    setBusy(true);
    if (await onSave({ title: title.trim(), details: details.trim(), priority })) onClose();
    else setBusy(false);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior="padding">
        <Pressable style={s.shade} onPress={close} accessibilityLabel="Close" />
        <View style={s.sheet}>
          <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: insets.bottom + 22, gap: 12 }} keyboardShouldPersistTaps="handled">
            <View style={s.grip} />
            <Title style={{ fontSize: 24 }}>{todo ? 'Task details' : 'New task'}</Title>
            <Field placeholder="What do you need to do?" value={title} onChangeText={setTitle} maxLength={200} autoCapitalize="sentences" autoFocus={!todo} />
            <Field placeholder="Add details, notes, steps…" value={details} onChangeText={setDetails} maxLength={2000} multiline
              autoCapitalize="sentences" textAlignVertical="top" style={{ minHeight: 110, paddingTop: 14 }} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {priorities.map((p, i) => (
                <Press key={p.name} style={[s.chip, priority === i && { backgroundColor: p.color, borderColor: p.color }]} onPress={() => setPriority(i)}>
                  <Text style={[s.chipText, priority === i && { color: '#fff' }]}>{p.name}</Text>
                </Press>
              ))}
            </View>
            <Button title={todo ? 'Update' : 'Add task'} busy={busy} onPress={save} />
            {todo && <Button title="Delete task" color={colors.paper} textColor={colors.danger} onPress={() => { onDelete(); onClose(); }} />}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  shade: { ...StyleSheet.absoluteFill, backgroundColor: '#17132A80' },
  sheet: { backgroundColor: colors.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32, maxHeight: '88%' },
  grip: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, backgroundColor: colors.line },
  chip: { minHeight: 40, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  chipText: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
});
