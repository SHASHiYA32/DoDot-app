import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import type { Todo } from './lib/stats';
import { check, supabase } from './lib/supabase';

export function useTodos() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      setTodos(check(await supabase.from('todos').select('*').order('created_at', { ascending: false }).limit(1000)) ?? []);
    } catch (e) {
      Alert.alert('Could not load tasks', (e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  // Show the change at once, then save; reload if saving fails.
  const run = async (next: (t: Todo[]) => Todo[], save: () => PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
    setTodos(next);
    try {
      check(await save());
      return true;
    } catch (e) {
      Alert.alert('Not saved', (e as Error).message);
      reload();
      return false;
    }
  };

  return {
    todos, loading, reload,
    async add(input: { title: string; details: string; priority: number }) {
      try {
        const row = check(await supabase.from('todos').insert(input).select().single()) as Todo;
        setTodos((t) => [row, ...t]);
        return true;
      } catch (e) {
        Alert.alert('Not saved', (e as Error).message);
        return false;
      }
    },
    async update(id: string, input: { title: string; details: string; priority: number }) {
      try {
        check(await supabase.from('todos').update(input).eq('id', id));
        setTodos((t) => t.map((x) => (x.id === id ? { ...x, ...input } : x)));
        return true;
      } catch (e) {
        Alert.alert('Not saved', (e as Error).message);
        return false;
      }
    },
    /** Puts a just-deleted task back exactly as it was. */
    restore(todo: Todo) {
      return run((t) => [todo, ...t].sort((a, b) => b.created_at.localeCompare(a.created_at)), () => supabase.from('todos').insert(todo));
    },
    toggle(todo: Todo) {
      const patch = { done: !todo.done, completed_at: todo.done ? null : new Date().toISOString() };
      return run((t) => t.map((x) => (x.id === todo.id ? { ...x, ...patch } : x)), () => supabase.from('todos').update(patch).eq('id', todo.id));
    },
    remove(id: string) {
      return run((t) => t.filter((x) => x.id !== id), () => supabase.from('todos').delete().eq('id', id));
    },
  };
}
export type Todos = ReturnType<typeof useTodos>;
