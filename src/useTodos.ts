import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Alert } from './components/Dialog';
import * as Crypto from 'expo-crypto';
import { scheduleReminders } from './lib/notify';
import { appliesOn, atMinute, dateKey, instanceId, missingToday, planReminders, visibleTodos, type Reminder, type Routine } from './lib/routine';
import type { Todo } from './lib/stats';
import * as store from './lib/store';
import { supabase } from './lib/supabase';
import type { Change } from './lib/sync-core';

export type TodoInput = { title: string; details: string; priority: number; due_at: string | null; alarm: boolean };
export type RoutineInput = Omit<Routine, 'id' | 'user_id' | 'created_at'>;

const newest = (a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at);
const put = (table: 'todos' | 'routines', row: Todo | Routine): Change => ({ kind: 'upsert', table, row });

export function useTodos(userId: string, extraReminders: Reminder[] = []) {
  const [all, setAll] = useState<Todo[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [loading, setLoading] = useState(true);
  const [day, setDay] = useState(dateKey(new Date()));
  const ready = useRef(false);

  const fromPhone = useCallback(async () => {
    const [t, r] = await Promise.all([store.readCache<Todo>('todos'), store.readCache<Routine>('routines')]);
    setAll(t.sort(newest));
    setRoutines(r.sort((a, b) => a.start_minute - b.start_minute));
    return { t, r };
  }, []);

  /** Creates today's tasks from the routines. */
  const fillToday = useCallback(async () => {
    const { t, r } = await fromPhone();
    const missing = missingToday(r, t);
    if (!missing.length) return;
    await store.commit(missing.map((row) => ({ kind: 'upsert', table: 'todos', row, ifAbsent: true })));
    await fromPhone();
  }, [fromPhone]);

  const reload = useCallback(async () => {
    const saved = await fromPhone(); // show the phone's copy at once
    if (saved.t.length || saved.r.length) setLoading(false);
    await store.refresh<Routine>('routines', () => supabase.from('routines').select('*'));
    await store.refresh<Todo>('todos', () => supabase.from('todos').select('*').order('created_at', { ascending: false }).limit(1000));
    await fillToday();
    ready.current = true;
    setLoading(false);
  }, [fromPhone, fillToday]);

  useEffect(() => {
    reload();
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') { setDay(dateKey(new Date())); reload(); } });
    const midnight = setInterval(() => setDay(dateKey(new Date())), 60_000);
    return () => { app.remove(); clearInterval(midnight); };
  }, [reload]);
  useEffect(() => { if (ready.current) fillToday(); }, [day, fillToday]);

  // Keep the phone's reminders in step with the lists.
  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(() => scheduleReminders(planReminders(all, routines, new Date(), 60, extraReminders)), 600);
    return () => clearTimeout(timer);
  }, [all, routines, loading, day, extraReminders]);

  const save = async (changes: Change[]) => {
    try {
      await store.commit(changes);
      await fromPhone();
      return true;
    } catch (e) {
      Alert.alert('Not saved', (e as Error).message);
      return false;
    }
  };
  const todos = useMemo(() => visibleTodos(all), [all, day]);

  return {
    todos, routines, loading, reload,
    add(input: TodoInput) {
      return save([put('todos', {
        ...input, id: Crypto.randomUUID(), user_id: userId, done: false, completed_at: null, created_at: new Date().toISOString(),
        remind: true, routine_id: null, routine_date: null, hidden: false,
      })]);
    },
    update(todo: Todo, input: TodoInput) {
      return save([put('todos', { ...todo, ...input })]);
    },
    toggle(todo: Todo) {
      return save([put('todos', { ...todo, done: !todo.done, completed_at: todo.done ? null : new Date().toISOString() })]);
    },
    remove(todo: Todo) {
      // A routine task is only hidden, otherwise the routine would create it again.
      return save([todo.routine_id ? put('todos', { ...todo, hidden: true }) : { kind: 'delete', table: 'todos', id: todo.id }]);
    },
    restore(todo: Todo) {
      return save([put('todos', { ...todo, hidden: false })]);
    },
    async saveRoutine(routine: Routine | null, input: RoutineInput) {
      const next: Routine = { ...input, id: routine?.id ?? Crypto.randomUUID(), user_id: userId, created_at: routine?.created_at ?? new Date().toISOString() };
      const changes = [put('routines', next)];
      const now = new Date();
      const current = all.find((t) => t.id === instanceId(next.id, dateKey(now)));
      if (current && !current.done) {
        changes.push(put('todos', {
          ...current, title: next.title, details: next.details, priority: next.priority, remind: next.remind, alarm: next.alarm,
          due_at: atMinute(now, next.start_minute).toISOString(), hidden: !appliesOn(next, now),
        }));
      }
      const ok = await save(changes);
      if (ok) await fillToday();
      return ok;
    },
    removeRoutine(routine: Routine) {
      const current = all.find((t) => t.id === instanceId(routine.id, dateKey(new Date())));
      const changes: Change[] = [{ kind: 'delete', table: 'routines', id: routine.id }];
      if (current && !current.done) changes.push(put('todos', { ...current, hidden: true }));
      return save(changes);
    },
  };
}
export type Todos = ReturnType<typeof useTodos>;
