import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { moodByDate, moodId, moodReminders, type MoodRow } from './lib/mood';
import { dateKey } from './lib/routine';
import * as store from './lib/store';
import { supabase } from './lib/supabase';

/** The daily mood log, kept on the phone first and synced like everything else. */
export function useMoods(userId: string) {
  const [rows, setRows] = useState<MoodRow[]>([]);
  const [remind, setRemindState] = useState(true);
  const [skipped, setSkipped] = useState('');
  const [ready, setReady] = useState(false);
  const [day, setDay] = useState(dateKey(new Date()));

  const load = useCallback(async () => {
    setRows(await store.readCache<MoodRow>('moods'));
    setRows(await store.refresh<MoodRow>('moods', () => supabase.from('moods').select('*').order('mood_date', { ascending: false }).limit(800)));
  }, []);
  useEffect(() => {
    AsyncStorage.multiGet([`dodot.moodRemind.${userId}`, `dodot.moodSkip.${userId}`]).then(([r, s]) => {
      setRemindState(r[1] !== '0');
      setSkipped(s[1] ?? '');
      setReady(true);
    });
    load();
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') { setDay(dateKey(new Date())); load(); } });
    return () => app.remove();
  }, [userId, load]);

  const byDate = useMemo(() => moodByDate(rows), [rows]);
  const logged = useMemo(() => new Set(rows.map((r) => r.mood_date)), [rows]);
  const reminders = useMemo(() => (remind ? moodReminders(logged) : []), [remind, logged, day]);

  return {
    rows, byDate, reminders, remind, day,
    /** True once per day, until a mood is logged or the person says "not now". */
    shouldAsk: ready && !byDate.has(day) && skipped !== day,
    async set(date: string, mood: number) {
      const row: MoodRow = { id: moodId(userId, date), user_id: userId, mood_date: date, mood, created_at: new Date().toISOString() };
      await store.commit([{ kind: 'upsert', table: 'moods', row }]);
      setRows(await store.readCache<MoodRow>('moods'));
    },
    skipToday() {
      setSkipped(day);
      AsyncStorage.setItem(`dodot.moodSkip.${userId}`, day).catch(() => {});
    },
    setRemind(on: boolean) {
      setRemindState(on);
      AsyncStorage.setItem(`dodot.moodRemind.${userId}`, on ? '1' : '0').catch(() => {});
    },
  };
}
export type Moods = ReturnType<typeof useMoods>;
