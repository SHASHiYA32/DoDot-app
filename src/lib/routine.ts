// Routines and reminder planning (pure, testable).
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { Todo } from './stats';

export type Routine = {
  id: string; user_id: string; title: string; details: string; priority: number;
  start_minute: number; end_minute: number; days: number[];
  remind: boolean; alarm: boolean; active: boolean; created_at: string;
};
export type Reminder = { title: string; body: string; at: Date; alarm: boolean; kind?: 'mood' };

export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const atMinute = (d: Date, minute: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(minute / 60), minute % 60);
export const clock = (minute: number) =>
  `${Math.floor(minute / 60) % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${minute < 720 ? 'AM' : 'PM'}`;
export const appliesOn = (r: Routine, d: Date) => r.active && r.days.includes(d.getDay());

/** Same routine + same day always gives the same id, so two phones cannot create duplicates. */
export function instanceId(routineId: string, date: string) {
  const h = bytesToHex(sha256(utf8ToBytes(`${routineId}|${date}`)));
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function instanceFor(r: Routine, day: Date): Todo {
  const date = dateKey(day);
  return {
    id: instanceId(r.id, date), user_id: r.user_id, title: r.title, details: r.details, priority: r.priority,
    done: false, completed_at: null, created_at: new Date().toISOString(),
    due_at: atMinute(day, r.start_minute).toISOString(), remind: r.remind, alarm: r.alarm,
    routine_id: r.id, routine_date: date, hidden: false,
  };
}

/** Today's routine tasks that do not exist yet. */
export function missingToday(routines: Routine[], todos: Todo[], now = new Date()) {
  const have = new Set(todos.map((t) => t.id));
  return routines.filter((r) => appliesOn(r, now)).map((r) => instanceFor(r, now)).filter((t) => !have.has(t.id));
}

/** Deleted tasks and yesterday's unfinished routine tasks are not shown. */
export const visibleTodos = (todos: Todo[], now = new Date()) =>
  todos.filter((t) => !t.hidden && !(t.routine_id && !t.done && (t.routine_date ?? '') < dateKey(now)));

export function planReminders(todos: Todo[], routines: Routine[], now = new Date(), max = 60, extra: Reminder[] = []): Reminder[] {
  const out: Reminder[] = [...extra];
  for (const t of visibleTodos(todos, now)) {
    if (t.done || !t.remind || !t.due_at) continue;
    const at = new Date(t.due_at);
    if (at > now) out.push({ title: t.title, body: t.details || 'It is time for this task.', at, alarm: t.alarm });
  }
  const have = new Set(todos.map((t) => t.id));
  for (let i = 0; i < 14; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    for (const r of routines) {
      if (!r.remind || !appliesOn(r, day) || have.has(instanceId(r.id, dateKey(day)))) continue;
      const at = atMinute(day, r.start_minute);
      if (at > now) out.push({ title: r.title, body: `Routine · ${clock(r.start_minute)} – ${clock(r.end_minute)}`, at, alarm: r.alarm });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, max);
}
