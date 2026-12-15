import { useState } from 'react';
import { Text, View } from 'react-native';
import { askPermission } from '../lib/notify';
import type { Routine } from '../lib/routine';
import { colors, fonts } from '../theme';
import type { RoutineInput } from '../useTodos';
import { Alert } from './Dialog';
import { Chip, PriorityPicker, Toggle } from './Fields';
import { Sheet } from './Sheet';
import { TimePicker } from './TimePicker';
import { Button, Field, Title } from './ui';

const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function RoutineSheet({ routine, onSave, onDelete, onClose }: {
  routine: Routine | null; onSave: (input: RoutineInput) => Promise<boolean>; onDelete: () => void; onClose: () => void;
}) {
  const [start] = useState<RoutineInput>(() => ({
    title: routine?.title ?? '', details: routine?.details ?? '', priority: routine?.priority ?? 1,
    start_minute: routine?.start_minute ?? 6 * 60, end_minute: routine?.end_minute ?? 7 * 60,
    days: routine?.days ?? [0, 1, 2, 3, 4, 5, 6], remind: routine?.remind ?? true, alarm: routine?.alarm ?? false, active: routine?.active ?? true,
  }));
  const [form, setForm] = useState(start);
  const [busy, setBusy] = useState(false);
  const change = (patch: Partial<RoutineInput>) => setForm((f) => ({ ...f, ...patch }));
  const label = { fontFamily: fonts.bold, color: colors.muted };

  const close = () => {
    if (busy) return;
    if (JSON.stringify(form) === JSON.stringify(start)) return onClose();
    Alert.alert('Discard changes?', undefined, [
      { text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: onClose },
    ]);
  };
  const save = async () => {
    if (!form.title.trim()) return Alert.alert('Give the routine a name first.');
    if (!form.days.length) return Alert.alert('Choose at least one day.');
    if (form.end_minute <= form.start_minute) return Alert.alert('Check the time slot', 'The end time must be after the start time.');
    setBusy(true);
    if (form.remind) await askPermission();
    if (await onSave({ ...form, title: form.title.trim(), details: form.details.trim(), alarm: form.remind && form.alarm })) onClose();
    else setBusy(false);
  };

  return (
    <Sheet onClose={close}>
      <Title style={{ fontSize: 24 }}>{routine ? 'Edit routine' : 'New routine'}</Title>
      <Field placeholder="Routine name, e.g. Morning workout" value={form.title} onChangeText={(title) => change({ title })} maxLength={200} autoCapitalize="sentences" autoFocus={!routine} />
      <Field placeholder="Details" value={form.details} onChangeText={(details) => change({ details })} maxLength={2000} autoCapitalize="sentences" />
      <Text style={label}>Starts</Text>
      <TimePicker minute={form.start_minute} onChange={(start_minute) => change({ start_minute })} />
      <Text style={label}>Ends</Text>
      <TimePicker minute={form.end_minute} onChange={(end_minute) => change({ end_minute })} />
      <Text style={label}>Repeat on</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {names.map((n, i) => (
          <Chip key={n} label={n} text={n[0]} on={form.days.includes(i)}
            onPress={() => change({ days: form.days.includes(i) ? form.days.filter((d) => d !== i) : [...form.days, i].sort() })} />
        ))}
      </View>
      <PriorityPicker value={form.priority} onChange={(priority) => change({ priority })} />
      <Toggle text="Remind me when it starts" value={form.remind} onChange={(remind) => change({ remind })} />
      {form.remind && <Toggle text="Ring like an alarm" value={form.alarm} onChange={(alarm) => change({ alarm })} />}
      {routine && <Toggle text="Routine is on" value={form.active} onChange={(active) => change({ active })} />}
      <Button title={routine ? 'Update' : 'Add routine'} busy={busy} onPress={save} />
      {routine && <Button title="Delete routine" color={colors.paper} textColor={colors.danger} onPress={() =>
        Alert.alert('Delete routine?', 'Finished tasks are kept.', [
          { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { onDelete(); onClose(); } },
        ])} />}
    </Sheet>
  );
}
