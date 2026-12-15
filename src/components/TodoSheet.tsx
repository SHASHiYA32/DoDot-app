// Used to add a task, or to edit it: details, time and reminder.
import { useState } from 'react';
import { View } from 'react-native';
import { askPermission } from '../lib/notify';
import { atMinute, dateKey } from '../lib/routine';
import type { Todo } from '../lib/stats';
import { colors } from '../theme';
import type { TodoInput } from '../useTodos';
import { Alert } from './Dialog';
import { Chip, PriorityPicker, Toggle } from './Fields';
import { Sheet } from './Sheet';
import { TimePicker } from './TimePicker';
import { Button, Field, Title } from './ui';

const addDays = (n: number) => new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + n);
const dayName = (d: Date, i: number) => (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }));

export function TodoSheet({ todo, onSave, onDelete, onClose }: {
  todo: Todo | null; onSave: (input: TodoInput) => Promise<boolean>; onDelete: () => void; onClose: () => void;
}) {
  const due = todo?.due_at ? new Date(todo.due_at) : null;
  const soon = new Date(Date.now() + 60 * 60_000);
  const [start] = useState(() => ({
    title: todo?.title ?? '', details: todo?.details ?? '', priority: todo?.priority ?? 1, alarm: todo?.alarm ?? false,
    timed: Boolean(due), date: dateKey(due ?? soon),
    minute: due ? due.getHours() * 60 + due.getMinutes() : soon.getHours() * 60 + Math.floor(soon.getMinutes() / 5) * 5,
  }));
  const [form, setForm] = useState(start);
  const [busy, setBusy] = useState(false);
  const change = (patch: Partial<typeof start>) => setForm((f) => ({ ...f, ...patch }));
  const days = Array.from({ length: 7 }, (_, i) => addDays(i));
  // Keep the task's own date selectable even when it is not in the coming week.
  if (due && !days.some((d) => dateKey(d) === start.date)) days.push(due);

  const close = () => {
    if (busy) return;
    if (JSON.stringify(form) === JSON.stringify(start)) return onClose();
    Alert.alert('Discard changes?', undefined, [
      { text: 'Keep editing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: onClose },
    ]);
  };
  const save = async () => {
    const title = form.title.trim();
    if (!title) return Alert.alert('Give the task a name first.');
    const [y, mo, d] = form.date.split('-').map(Number);
    const at = atMinute(new Date(y, mo - 1, d), form.minute);
    const moved = !due || at.getTime() !== due.getTime();
    if (form.timed && moved && at.getTime() <= Date.now()) return Alert.alert('That time has passed', 'Choose a later time for the reminder.');
    setBusy(true);
    if (form.timed) await askPermission();
    const ok = await onSave({ title, details: form.details.trim(), priority: form.priority, due_at: form.timed ? at.toISOString() : null, alarm: form.timed && form.alarm });
    if (ok) onClose();
    else setBusy(false);
  };

  return (
    <Sheet onClose={close}>
      <Title style={{ fontSize: 24 }}>{todo ? 'Task details' : 'New task'}</Title>
      <Field placeholder="What do you need to do?" value={form.title} onChangeText={(title) => change({ title })} maxLength={200} autoCapitalize="sentences" autoFocus={!todo} />
      <Field placeholder="Add details, notes, steps…" value={form.details} onChangeText={(details) => change({ details })} maxLength={2000} multiline
        autoCapitalize="sentences" textAlignVertical="top" style={{ minHeight: 90, paddingTop: 14 }} />
      <PriorityPicker value={form.priority} onChange={(priority) => change({ priority })} />
      <Toggle text="Remind me at a time" value={form.timed} onChange={(timed) => change({ timed })} />
      {form.timed && (
        <>
          {/* routine tasks belong to their day */}
          {!todo?.routine_id && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {days.map((d, i) => <Chip key={dateKey(d)} text={dayName(d, i)} on={form.date === dateKey(d)} onPress={() => change({ date: dateKey(d) })} />)}
            </View>
          )}
          <TimePicker minute={form.minute} onChange={(minute) => change({ minute })} />
          <Toggle text="Ring like an alarm" value={form.alarm} onChange={(alarm) => change({ alarm })} />
        </>
      )}
      <Button title={todo ? 'Update' : 'Add task'} busy={busy} onPress={save} />
      {todo && <Button title="Delete task" color={colors.paper} textColor={colors.danger} onPress={() => { onDelete(); onClose(); }} />}
    </Sheet>
  );
}
