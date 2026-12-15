export type Todo = {
  id: string; title: string; details: string; priority: number; done: boolean;
  completed_at: string | null; created_at: string;
  user_id: string; due_at: string | null; remind: boolean; alarm: boolean;
  routine_id: string | null; routine_date: string | null; hidden: boolean;
};

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const daysAgo = (now: Date, n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);

export function todoStats(todos: Todo[], now = new Date()) {
  const perDay = new Map<string, number>();
  for (const t of todos) {
    if (t.done && t.completed_at) {
      const k = dayKey(new Date(t.completed_at));
      perDay.set(k, (perDay.get(k) ?? 0) + 1);
    }
  }
  const done = todos.filter((t) => t.done).length;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = daysAgo(now, 6 - i);
    return { label: 'SMTWTFS'[d.getDay()], count: perDay.get(dayKey(d)) ?? 0 };
  });
  // A streak stays alive until a full day passes with nothing finished.
  let streak = 0;
  let i = perDay.has(dayKey(now)) ? 0 : 1;
  while (perDay.has(dayKey(daysAgo(now, i)))) { streak++; i++; }
  return {
    total: todos.length, done, open: todos.length - done,
    percent: todos.length ? Math.round((done / todos.length) * 100) : 0,
    today: perDay.get(dayKey(now)) ?? 0, streak, week,
  };
}
