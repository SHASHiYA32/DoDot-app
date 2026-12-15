import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Alert } from '../components/Dialog';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { Button, Field, Press, Title } from '../components/ui';
import { cachedEntries, deleteEntry, listEntries, loadPhoto, saveEntry, wipe, type Entry } from '../lib/diary';
import { colors, fonts, type DiaryTheme } from '../theme';

type Props = { userId: string; dek: Uint8Array; theme: DiaryTheme; onLock: () => void; holdLock: <T>(work: () => Promise<T>) => Promise<T>; onEditing: (editing: boolean) => void };
const moods = ['😊', '🥰', '😌', '😐', '😔', '😤'];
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

export function DiaryScreen({ userId, dek, theme, onLock, holdLock, onEditing }: Props) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Entry | 'new' | null>(null);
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

  if (editing) {
    return <Editor userId={userId} dek={dek} theme={theme} holdLock={holdLock} entry={editing === 'new' ? null : editing}
      onClose={(changed) => { setEditing(null); if (changed) reload(); }} />;
  }
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 130, gap: 14 }}>
      <View style={s.head}>
        <Title style={{ color: theme.ink, flex: 1 }}>My diary</Title>
        <Press label="Lock diary" onPress={onLock} style={[s.round, { backgroundColor: theme.card }]}><Ionicons name="lock-closed" size={20} color={theme.accent} /></Press>
      </View>
      <Button title="New entry" color={theme.accent} onPress={() => setEditing('new')} />
      {!!error && <><Text style={[s.note, { color: theme.ink }]}>{error}</Text><Button title="Try again" color={theme.accent} onPress={reload} /></>}
      {!entries && !error && <ActivityIndicator color={theme.accent} />}
      {entries?.length === 0 && <Text style={[s.note, { color: theme.muted }]}>Your first page is waiting.</Text>}
      {entries?.map((e, i) => (
        <Animated.View key={e.id} entering={FadeInDown.delay(Math.min(i, 5) * 50).duration(240)}>
          <Press onPress={() => setEditing(e)} style={[s.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
            <Text style={[s.date, { color: theme.accent }]}>{e.mood}  {e.date}</Text>
            <Text style={[s.cardTitle, { color: theme.ink }]}>{e.title || 'Untitled'}</Text>
            <Text numberOfLines={3} style={{ fontFamily: fonts.body, color: theme.muted, lineHeight: 20 }}>{e.body}</Text>
            {e.images.length > 0 && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                {e.images.slice(0, 3).map((p) => <Photo key={p} dek={dek} path={p} size={76} />)}
              </View>
            )}
          </Press>
        </Animated.View>
      ))}
    </ScrollView>
  );
}

function Editor({ userId, dek, theme, entry, holdLock, onClose }: {
  userId: string; dek: Uint8Array; theme: DiaryTheme; entry: Entry | null; holdLock: Props['holdLock']; onClose: (changed: boolean) => void;
}) {
  const [title, setTitle] = useState(entry?.title ?? '');
  const [body, setBody] = useState(entry?.body ?? '');
  const [mood, setMood] = useState(entry?.mood ?? moods[0]);
  const [keep, setKeep] = useState(entry?.images ?? []);
  const [added, setAdded] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const dirty = title !== (entry?.title ?? '') || body !== (entry?.body ?? '') || mood !== (entry?.mood ?? moods[0])
    || added.length > 0 || keep.length !== (entry?.images.length ?? 0);
  const room = MAX_PHOTOS - keep.length - added.length;
  // The photo picker makes readable copies in the app cache; remove them when the editor closes.
  const picked = useRef<string[]>([]);
  useEffect(() => () => picked.current.forEach(wipe), []);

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
    if (!title.trim() && !body.trim() && keep.length + added.length === 0) return Alert.alert('Write something or add a photo first.');
    setBusy(true);
    try {
      await saveEntry(userId, dek, entry, { title: title.trim(), body, mood }, keep, added);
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
          <Text style={{ flex: 1, fontFamily: fonts.bold, color: theme.muted }}>{entry?.date ?? 'Today'}</Text>
          {entry && <Press label="Delete entry" onPress={remove} style={[s.round, { backgroundColor: theme.card }]}><Ionicons name="trash-outline" size={20} color={colors.danger} /></Press>}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {moods.map((m) => (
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
        <Button title="Save entry" color={theme.accent} busy={busy} onPress={save} />
      </Animated.ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  round: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  note: { fontFamily: fonts.body, textAlign: 'center' },
  card: { borderRadius: 24, borderWidth: 1, padding: 18, gap: 6 },
  date: { fontFamily: fonts.bold, fontSize: 12 },
  cardTitle: { fontFamily: fonts.title, fontSize: 20 },
  x: { position: 'absolute', top: 2, right: 2 },
  add: { width: 96, height: 96, borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
});
