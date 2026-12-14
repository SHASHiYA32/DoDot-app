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
    } catch (e) {
      Alert.alert('Not saved', (e as Error).message);
      reload();
    }
  };

  return {
    todos, loading, reload,
    async add(title: string, priority: number) {
      try {
        const row = check(await supabase.from('todos').insert({ title, priority }).select().single()) as Todo;
        setTodos((t) => [row, ...t]);
        return true;
      } catch (e) {
        Alert.alert('Not saved', (e as Error).message);
        return false;
      }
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
