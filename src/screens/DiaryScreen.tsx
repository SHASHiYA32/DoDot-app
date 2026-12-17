import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Alert } from '../components/Dialog';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Calendar } from '../components/Calendar';
import { DrawingPad, DrawingView } from '../components/Draw';
import { MoodFace, MoodInsights, MoodSheet } from '../components/Mood';
import { TagChip, TagInput } from '../components/Tags';
import { Button, Field, Press, Title } from '../components/ui';
import { LocalMemo, MAX_MEMOS, Recorder, SavedMemo } from '../components/Voice';
import { cachedEntries, deleteEntry, listEntries, loadPhoto, saveEntry, wipe, type Drawing, type Entry, type Memo } from '../lib/diary';
import { moodList } from '../lib/mood';
import { dateKey } from '../lib/routine';
import type { Moods } from '../useMoods';
import { colors, fonts, type DiaryTheme, themed } from '../theme';

type Props = { userId: string; dek: Uint8Array; theme: DiaryTheme; moods: Moods; onLock: () => void; holdLock: <T>(work: () => Promise<T>) => Promise<T>; onEditing: (editing: boolean) => void };
type View_ = 'list' | 'calendar' | 'insights';
const MAX_DRAWINGS = 4;
const feelings = ['😊', '🥰', '😌', '😐', '😔', '😤'];
const MAX_PHOTOS = 6;

function Photo({ dek, path, size }: { dek: Uint8Array; path: string; size: number }) {
  const [uri, setUri] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    loadPhoto(dek, path).then((u) => live && setUri(u)).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [dek, path]);
  return (
    <View style={{ width: size, height: size, borderRadius: 14, overflow: 'hidden', backgroundColor: '#8883', alignItems: 'center', justifyContent: 'center' }}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size }} />
        : failed ? <Ionicons name="alert-circle-outline" size={22} color="#888" /> : <ActivityIndicator />}
    </View>
  );
}

export function DiaryScreen({ userId, dek, theme, moods, onLock, holdLock, onEditing }: Props) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<{ entry: Entry | null; date: string } | null>(null);
  const [view, setView] = useState<View_>('list');
  const [tag, setTag] = useState<string | null>(null);
  const [day, setDay] = useState(dateKey(new Date()));
  const [askMood, setAskMood] = useState(false);
  const reload = useCallback(async () => {
    setError('');
    try {
      const saved = await cachedEntries(userId, dek);
      if (saved.length) setEntries(saved); // show the phone's copy while syncing
      setEntries(await listEntries(userId, dek));
    } catch (e) { setError((e as Error).message); }
  }, [userId, dek]);
  useEffect(() => { reload(); }, [reload]);
  // Hide the tab bar while writing, so a stray tap cannot throw the draft away.
  useEffect(() => {
    onEditing(editing !== null);
    return () => onEditing(false);
  }, [editing, onEditing]);

  const allTags = useMemo(() => {
    const n = new Map<string, number>();
    entries?.forEach((e) => e.tags.forEach((t) => n.set(t, (n.get(t) ?? 0) + 1)));
    return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [entries]);
  const entryDays = useMemo(() => new Set(entries?.map((e) => e.date)), [entries]);
  const shown = useMemo(() => (tag ? entries?.filter((e) => e.tags.includes(tag)) : entries), [entries, tag]);
  const today = dateKey(new Date());

  if (editing) {
    return <Editor userId={userId} dek={dek} theme={theme} holdLock={holdLock} entry={editing.entry} date={editing.date} suggestions={allTags}
      onClose={(changed) => { setEditing(null); if (changed) reload(); }} />;
  }
  const dayEntries = entries?.filter((e) => e.date === day) ?? [];
  const dayMood = moods.byDate.get(day);
  const card = (e: Entry, i: number) => (
    <Animated.View key={e.id} entering={FadeInDown.delay(Math.min(i, 5) * 50).duration(240)}>
      <Press onPress={() => setEditing({ entry: e, date: e.date })} style={[s.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
        <Text style={[s.date, { color: theme.accent }]}>{e.mood}  {e.date}</Text>
        <Text style={[s.cardTitle, { color: theme.ink }]}>{e.title || 'Untitled'}</Text>
        {!!e.body && <Text numberOfLines={3} style={{ fontFamily: fonts.body, color: theme.muted, lineHeight: 20 }}>{e.body}</Text>}
        {e.tags.length > 0 && <Text numberOfLines={1} style={[s.tags, { color: theme.accent }]}>{e.tags.map((t) => '#' + t).join('  ')}</Text>}
        {(e.images.length > 0 || e.drawings.length > 0) && (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
            {e.images.slice(0, 3).map((p) => <Photo key={p} dek={dek} path={p} size={76} />)}
            {e.drawings.slice(0, 2).map((d) => <DrawingView key={d.id} drawing={d} width={76} />)}
          </View>
        )}
        {e.memos.length > 0 && (
          <View style={s.badge}><Ionicons name="mic" size={14} color={theme.accent} /><Text style={[s.badgeText, { color: theme.muted }]}>{e.memos.length} voice memo{e.memos.length > 1 ? 's' : ''}</Text></View>
        )}
      </Press>
    </Animated.View>
  );
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 14 }}>
      <View style={s.head}>
        <Title style={{ color: theme.ink, flex: 1 }}>My diary</Title>
        <Press label="Lock diary" onPress={onLock} style={[s.round, { backgroundColor: theme.card }]}><Ionicons name="lock-closed" size={20} color={theme.accent} /></Press>
      </View>
      <View style={[s.seg, { backgroundColor: theme.card, borderColor: theme.line }]} accessibilityRole="tablist">
        {(['list', 'calendar', 'insights'] as const).map((v) => (
          <Press key={v} label={v} onPress={() => setView(v)} style={[s.segItem, view === v && { backgroundColor: theme.accent }]}>
            <Text style={[s.segText, { color: view === v ? '#fff' : theme.muted }]}>{v[0].toUpperCase() + v.slice(1)}</Text>
          </Press>
        ))}
      </View>
      {!!error && <><Text style={[s.note, { color: theme.ink }]}>{error}</Text><Button title="Try again" color={theme.accent} onPress={reload} /></>}
      {!entries && !error && <ActivityIndicator color={theme.accent} />}

      {view === 'list' && (
        <>
          <Button title="New entry" color={theme.accent} textColor="#fff" onPress={() => setEditing({ entry: null, date: today })} />
          {allTags.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <TagChip tag="all" theme={theme} on={!tag} onPress={() => setTag(null)} />
              {allTags.map((t) => <TagChip key={t} tag={t} theme={theme} on={tag === t} onPress={() => setTag(tag === t ? null : t)} />)}
            </ScrollView>
          )}
          {entries?.length === 0 && <Text style={[s.note, { color: theme.muted }]}>Your first page is waiting.</Text>}
          {shown?.map(card)}
        </>
      )}

      {view === 'calendar' && (
        <>
          <Calendar theme={theme} selected={day} onSelect={setDay} entryDays={entryDays} moods={moods.byDate} />
          <View style={s.head}>
            <Text style={[s.dayTitle, { color: theme.ink }]}>{new Date(day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
            <Press label={dayMood === undefined ? 'Add mood' : `Mood ${moodList[dayMood].name}, change`} onPress={() => setAskMood(true)}>
              {dayMood === undefined ? <View style={[s.addMood, { borderColor: theme.accent }]}><Text style={[s.badgeText, { color: theme.accent }]}>+ Mood</Text></View> : <MoodFace mood={dayMood} size={40} />}
            </Press>
          </View>
          {dayEntries.map(card)}
          {dayEntries.length === 0 && <Text style={[s.note, { color: theme.muted }]}>{day > today ? 'This day has not happened yet.' : 'Nothing written on this day.'}</Text>}
          {day <= today && <Button title={dayEntries.length ? 'Add another page' : 'Write this day'} color={theme.accent} textColor="#fff" onPress={() => setEditing({ entry: null, date: day })} />}
        </>
      )}

      {view === 'insights' && <MoodInsights rows={moods.rows} entryDays={entryDays} />}

      {askMood && <MoodSheet date={day} current={dayMood} onPick={(m) => { moods.set(day, m).catch((e) => Alert.alert('Not saved', (e as Error).message)); }} onClose={() => setAskMood(false)} />}
    </ScrollView>
  );
}

function Editor({ userId, dek, theme, entry, date, suggestions, holdLock, onClose }: {
  userId: string; dek: Uint8Array; theme: DiaryTheme; entry: Entry | null; date: string; suggestions: string[]; holdLock: Props['holdLock']; onClose: (changed: boolean) => void;
}) {
  const [title, setTitle] = useState(entry?.title ?? '');
  const [body, setBody] = useState(entry?.body ?? '');
  const [mood, setMood] = useState(entry?.mood ?? feelings[0]);
  const [keep, setKeep] = useState(entry?.images ?? []);
  const [added, setAdded] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>(entry?.tags ?? []);
  const [drawings, setDrawings] = useState<Drawing[]>(entry?.drawings ?? []);
  const [pad, setPad] = useState<Drawing | 'new' | null>(null);
  const [memoKeep, setMemoKeep] = useState<Memo[]>(entry?.memos ?? []);
  const [memoAdded, setMemoAdded] = useState<{ uri: string; secs: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const dirty = tags.join() !== (entry?.tags ?? []).join() || drawings !== (entry?.drawings ?? drawings) || (!entry && drawings.length > 0)
    || memoAdded.length > 0 || memoKeep.length !== (entry?.memos.length ?? 0) || title !== (entry?.title ?? '') || body !== (entry?.body ?? '') || mood !== (entry?.mood ?? feelings[0])
    || added.length > 0 || keep.length !== (entry?.images.length ?? 0);
  const room = MAX_PHOTOS - keep.length - added.length;
  // The photo picker makes readable copies in the app cache; remove them when the editor closes.
  const picked = useRef<string[]>([]);
  const memoFiles = useRef<string[]>([]);
  memoFiles.current = memoAdded.map((m) => m.uri);
  useEffect(() => () => { picked.current.forEach(wipe); }, []);
  // Recordings that were never saved are removed too (saved ones are already gone: saveEntry deletes them).
  const saved = useRef(false);
  useEffect(() => () => { if (!saved.current) memoFiles.current.forEach(wipe); }, []);

  const close = useCallback(() => {
    if (busy) return;
    if (!dirty) return onClose(false);
    Alert.alert('Discard changes?', undefined, [
      { text: 'Keep writing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: () => onClose(false) },
    ]);
  }, [busy, dirty, onClose]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
    return () => sub.remove();
  }, [close]);

  const pick = async () => {
    // holdLock stops auto-lock while the phone's photo picker is on top
    const res = await holdLock(() => ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: room, quality: 1 }));
    if (!res.canceled) picked.current.push(...res.assets.map((x) => x.uri));
    if (!res.canceled) setAdded((a) => [...a, ...res.assets.map((x) => x.uri)].slice(0, MAX_PHOTOS - keep.length));
  };
  const save = async () => {
    if (!title.trim() && !body.trim() && keep.length + added.length + drawings.length + memoKeep.length + memoAdded.length === 0) return Alert.alert('Write something first', 'Add some text, a photo, a drawing or a voice memo.');
    setBusy(true);
    try {
      await saveEntry(userId, dek, entry, { title: title.trim(), body, mood, tags, drawings }, keep, added, { keep: memoKeep, added: memoAdded }, date);
      saved.current = true;
      onClose(true);
    } catch (e) {
      Alert.alert('Not saved', (e as Error).message);
      setBusy(false);
    }
  };
  const remove = () => Alert.alert('Delete this entry?', 'This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => {
      try { await deleteEntry(entry!); onClose(true); } catch (e) { Alert.alert('Not deleted', (e as Error).message); }
    } },
  ]);
  const input = { backgroundColor: theme.card, borderColor: theme.line, color: theme.ink };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <Animated.ScrollView entering={FadeIn.duration(200)} contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={s.head}>
          <Press label="Back" onPress={close} style={[s.round, { backgroundColor: theme.card }]}><Ionicons name="chevron-back" size={22} color={theme.ink} /></Press>
          <Text style={{ flex: 1, fontFamily: fonts.bold, color: theme.muted }}>{new Date((entry?.date ?? date) + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          {entry && <Press label="Delete entry" onPress={remove} style={[s.round, { backgroundColor: theme.card }]}><Ionicons name="trash-outline" size={20} color={colors.danger} /></Press>}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {feelings.map((m) => (
            <Press key={m} label={`Mood ${m}`} onPress={() => setMood(m)} style={[s.round, { backgroundColor: m === mood ? theme.accent : theme.card }]}>
              <Text style={{ fontSize: 20 }}>{m}</Text>
            </Press>
          ))}
        </View>
        <Field placeholder="Title" placeholderTextColor={theme.muted} value={title} onChangeText={setTitle} style={[input, { fontFamily: fonts.title, fontSize: 20 }]} autoCapitalize="sentences" maxLength={120} />
        <Field placeholder="Dear diary…" placeholderTextColor={theme.muted} value={body} onChangeText={setBody} multiline textAlignVertical="top" autoCapitalize="sentences" style={[input, { minHeight: 220, paddingTop: 16, lineHeight: 23 }]} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {keep.map((p) => (
            <Press key={p} label="Remove photo" onPress={() => setKeep((k) => k.filter((x) => x !== p))}>
              <Photo dek={dek} path={p} size={96} /><Ionicons style={s.x} name="close-circle" size={22} color={theme.accent} />
            </Press>
          ))}
          {added.map((u) => (
            <Press key={u} label="Remove photo" onPress={() => setAdded((a) => a.filter((x) => x !== u))}>
              <Image source={{ uri: u }} style={{ width: 96, height: 96, borderRadius: 14 }} /><Ionicons style={s.x} name="close-circle" size={22} color={theme.accent} />
            </Press>
          ))}
          {room > 0 && (
            <Press label="Add photos" onPress={pick} style={[s.add, { borderColor: theme.accent }]}><Ionicons name="image-outline" size={26} color={theme.accent} /></Press>
          )}
        </View>
        <Text style={[s.section, { color: theme.muted }]}>Drawings</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {drawings.map((d) => (
            <View key={d.id}>
              <Press label="Edit drawing" onPress={() => setPad(d)}><DrawingView drawing={d} width={96} /></Press>
              <Press label="Remove drawing" onPress={() => setDrawings((x) => x.filter((y) => y.id !== d.id))} style={s.x}><Ionicons name="close-circle" size={22} color={theme.accent} /></Press>
            </View>
          ))}
          {drawings.length < MAX_DRAWINGS && (
            <Press label="Add drawing" onPress={() => setPad('new')} style={[s.add, { borderColor: theme.accent }]}><Ionicons name="brush-outline" size={26} color={theme.accent} /></Press>
          )}
        </View>
        <Text style={[s.section, { color: theme.muted }]}>Voice memos</Text>
        {memoKeep.map((m) => <SavedMemo key={m.path} dek={dek} path={m.path} secs={m.secs} theme={theme} onRemove={() => setMemoKeep((k) => k.filter((x) => x.path !== m.path))} />)}
        {memoAdded.map((m) => <LocalMemo key={m.uri} uri={m.uri} secs={m.secs} theme={theme} onRemove={() => { wipe(m.uri); setMemoAdded((a) => a.filter((x) => x.uri !== m.uri)); }} />)}
        {memoKeep.length + memoAdded.length < MAX_MEMOS && <Recorder theme={theme} holdLock={holdLock} onDone={(m) => setMemoAdded((a) => [...a, m])} />}
        <Text style={[s.section, { color: theme.muted }]}>Hashtags</Text>
        <TagInput tags={tags} onChange={setTags} suggestions={suggestions} theme={theme} />
        <Button title="Save entry" color={theme.accent} textColor="#fff" busy={busy} onPress={save} />
        {pad && <DrawingPad initial={pad === 'new' ? null : pad} onClose={() => setPad(null)}
          onSave={(d) => setDrawings((x) => (x.some((y) => y.id === d.id) ? x.map((y) => (y.id === d.id ? d : y)) : [...x, d]))} />}
      </Animated.ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  round: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  note: { fontFamily: fonts.body, textAlign: 'center' },
  card: { borderRadius: 24, borderWidth: 1, padding: 18, gap: 6 },
  date: { fontFamily: fonts.bold, fontSize: 12 },
  cardTitle: { fontFamily: fonts.title, fontSize: 20 },
  x: { position: 'absolute', top: 2, right: 2 },
  tags: { fontFamily: fonts.semi, fontSize: 13 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  badgeText: { fontFamily: fonts.semi, fontSize: 12.5 },
  seg: { flexDirection: 'row', padding: 4, borderRadius: 24, borderWidth: 1 },
  segItem: { flex: 1, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  segText: { fontFamily: fonts.bold, fontSize: 14 },
  dayTitle: { flex: 1, fontFamily: fonts.title, fontSize: 20, letterSpacing: -0.4 },
  addMood: { height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  section: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 6 },
  add: { width: 96, height: 96, borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
}));
