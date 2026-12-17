// Mood and diary calendar rules (pure, testable).
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { Reminder } from './routine';

const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const moodList = [
  { id: 0, name: 'Happy', color: '#2DD4BF' },
  { id: 1, name: 'Good', color: '#818CF8' },
  { id: 2, name: 'Fine', color: '#C4B5FD' },
  { id: 3, name: 'Sad', color: '#FDBA74' },
  { id: 4, name: 'Unhappy', color: '#F472B6' },
] as const;

export type MoodRow = { id: string; user_id: string; mood_date: string; mood: number; created_at: string };

/** One row per user and day, so two phones never make two moods for the same day. */
export function moodId(userId: string, date: string) {
  const h = bytesToHex(sha256(utf8ToBytes(`mood|${userId}|${date}`)));
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const moodByDate = (rows: MoodRow[]) => new Map(rows.map((r) => [r.mood_date, r.mood]));

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Days in a row, counting back from today (or yesterday, if today is still empty). */
export function streak(days: Set<string>, now = new Date()) {
  let n = 0;
  let i = days.has(dateKey(now)) ? 0 : 1;
  while (days.has(dateKey(addDays(now, -i)))) { n++; i++; }
  return n;
}

export const lastDays = (n: number, now = new Date()) => Array.from({ length: n }, (_, i) => addDays(now, i - (n - 1)));

/** Share of each mood over the last `n` days, as whole percents that add up to 100. */
export function moodShare(rows: MoodRow[], n = 30, now = new Date()) {
  const from = dateKey(addDays(now, -(n - 1)));
  const inRange = rows.filter((r) => r.mood_date >= from);
  const counts = moodList.map((m) => inRange.filter((r) => r.mood === m.id).length);
  const total = inRange.length;
  if (!total) return moodList.map((m) => ({ ...m, count: 0, percent: 0 }));
  const raw = counts.map((c) => (c / total) * 100);
  const percent = raw.map(Math.floor);
  let left = 100 - percent.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - percent[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { percent[i]++; left--; } });
  return moodList.map((m, i) => ({ ...m, count: counts[i], percent: percent[i] }));
}

/** 7 evenings of "How was your day?", skipping today once a mood is logged. */
export function moodReminders(logged: Set<string>, now = new Date(), hour = 20): Reminder[] {
  const out: Reminder[] = [];
  for (let i = 0; i < 7; i++) {
    const day = addDays(now, i);
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0);
    if (at > now && !(i === 0 && logged.has(dateKey(day)))) out.push({ title: 'How was your day?', body: 'Tap to log your mood.', at, alarm: false, kind: 'mood' });
  }
  return out;
}

/** The weeks of a month as rows of 7 cells (Sunday first). Empty cells are null. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = new Date(year, month, 1);
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array(first.getDay()).fill(null);
  for (let d = 1; d <= count; d++) cells.push(dateKey(new Date(year, month, d)));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** Tags are typed freely: "#Hello World" becomes "hello". Letters of any language are kept. */
export const cleanTag = (raw: string) => raw.toLowerCase().replace(/[^\p{L}\p{N}_]/gu, '').slice(0, 24);
