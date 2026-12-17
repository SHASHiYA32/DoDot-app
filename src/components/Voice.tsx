import { Ionicons } from '@expo/vector-icons';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { loadBytes, wipe } from '../lib/diary';
import { fonts, themed, type DiaryTheme } from '../theme';
import { Alert } from './Dialog';
import { Press } from './ui';

export const MAX_SECS = 240;
export const MAX_MEMOS = 5;
// Speech does not need studio quality. Mono at 64 kbps keeps a 4 minute memo near 2 MB.
const PRESET = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000, sampleRate: 22050 };

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Records a voice memo. Calls onDone with the file in the app cache; the editor encrypts it on save. */
export function Recorder({ theme, onDone, holdLock }: { theme: DiaryTheme; onDone: (m: { uri: string; secs: number }) => void; holdLock: <T>(w: () => Promise<T>) => Promise<T> }) {
  const recorder = useAudioRecorder(PRESET);
  const [on, setOn] = useState(false);
  const [secs, setSecs] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const live = useRef(false);

  const stop = async (keep: boolean) => {
    clearInterval(timer.current);
    if (!live.current) return;
    live.current = false;
    setOn(false);
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      const uri = recorder.uri;
      if (uri && keep && recorder.currentTime >= 1) onDone({ uri, secs: Math.round(recorder.currentTime) });
      else if (uri) wipe(uri);
    } catch (e) { Alert.alert('Recording failed', (e as Error).message); }
  };
  const start = async () => {
    const ok = await holdLock(() => requestRecordingPermissionsAsync());
    if (!ok.granted) {
      return Alert.alert('Microphone is off', 'Allow the microphone for DoDot in Settings to record voice memos.', [
        { text: 'Not now', style: 'cancel' }, { text: 'Open settings', onPress: () => Linking.openSettings() },
      ]);
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      live.current = true;
      setSecs(0);
      setOn(true);
      timer.current = setInterval(() => {
        const t = Math.floor(recorder.currentTime);
        setSecs(t);
        if (t >= MAX_SECS) stop(true);
      }, 250);
    } catch (e) { Alert.alert('Could not record', (e as Error).message); }
  };
  // Leaving the editor mid-recording throws the recording away.
  useEffect(() => () => { clearInterval(timer.current); if (live.current) { live.current = false; recorder.stop().then(() => recorder.uri && wipe(recorder.uri)).catch(() => {}); } }, [recorder]);

  return on ? (
    <View style={[s.row, { backgroundColor: theme.card, borderColor: theme.accent }]}>
      <View style={s.dot} />
      <Text style={[s.time, { color: theme.ink }]}>{clock(secs)} <Text style={{ color: theme.muted }}>/ {clock(MAX_SECS)}</Text></Text>
      <Press label="Stop recording" onPress={() => stop(true)} style={[s.btn, { backgroundColor: theme.accent }]}><Ionicons name="stop" size={18} color="#fff" /></Press>
      <Press label="Cancel recording" onPress={() => stop(false)} style={[s.btn, { backgroundColor: theme.line }]}><Ionicons name="close" size={20} color={theme.ink} /></Press>
    </View>
  ) : (
    <Press label="Record a voice memo" onPress={start} style={[s.add, { borderColor: theme.accent }]}>
      <Ionicons name="mic-outline" size={20} color={theme.accent} /><Text style={[s.addText, { color: theme.accent }]}>Record voice memo</Text>
    </Press>
  );
}

/** Plays a memo that is still a file in the cache (just recorded). */
export function LocalMemo({ uri, secs, theme, onRemove }: { uri: string; secs: number; theme: DiaryTheme; onRemove: () => void }) {
  return <Player source={uri} secs={secs} theme={theme} onRemove={onRemove} />;
}

/** Plays a saved memo. It is decrypted into the cache only while the row is on screen. */
export function SavedMemo({ dek, path, secs, theme, onRemove }: { dek: Uint8Array; path: string; secs: number; theme: DiaryTheme; onRemove?: () => void }) {
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const made = useRef<string | null>(null);
  const load = async () => {
    if (uri || made.current) return;
    try {
      const f = new File(Paths.cache, `memo-${Date.now()}.m4a`);
      f.create({ overwrite: true });
      f.write(await loadBytes(dek, path));
      made.current = f.uri;
      setUri(f.uri);
    } catch { setFailed(true); }
  };
  useEffect(() => () => { if (made.current) wipe(made.current); }, []);
  return <Player source={uri} secs={secs} theme={theme} onRemove={onRemove} onFirstPlay={load} failed={failed} />;
}

function Player({ source, secs, theme, onRemove, onFirstPlay, failed }: { source: string | null; secs: number; theme: DiaryTheme; onRemove?: () => void; onFirstPlay?: () => Promise<void>; failed?: boolean }) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [want, setWant] = useState(false);
  const loaded = useRef<string | null>(null);

  useEffect(() => {
    if (!source || !want || loaded.current === source) return;
    loaded.current = source;
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    player.replace({ uri: source });
    player.play();
  }, [source, want, player]);
  useEffect(() => { if (status.didJustFinish) player.seekTo(0).catch(() => {}); }, [status.didJustFinish, player]);

  const playing = status.playing;
  const toggle = async () => {
    if (playing) return player.pause();
    if (loaded.current) return player.play();
    setWant(true);
    if (!source) await onFirstPlay?.();
  };
  const total = status.duration || secs;
  const done = Math.min(status.currentTime || 0, total);
  return (
    <View style={[s.row, { backgroundColor: theme.card, borderColor: theme.line }]}>
      <Press label={playing ? 'Pause memo' : 'Play memo'} onPress={toggle} disabled={failed} style={[s.btn, { backgroundColor: theme.accent }]}>
        <Ionicons name={playing ? 'pause' : 'play'} size={18} color="#fff" />
      </Press>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={[s.track, { backgroundColor: theme.line }]}><View style={[s.fill, { backgroundColor: theme.accent, width: `${total ? (done / total) * 100 : 0}%` }]} /></View>
        <Text style={[s.small, { color: failed ? '#E5484D' : theme.muted }]}>{failed ? 'Could not load this memo' : `${clock(done)} / ${clock(total)}`}</Text>
      </View>
      {onRemove && <Press label="Remove voice memo" onPress={onRemove} style={s.x}><Ionicons name="close-circle" size={24} color={theme.muted} /></Press>}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 22, borderWidth: 1 },
  btn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#E5484D', marginLeft: 8 },
  time: { flex: 1, fontFamily: fonts.bold, fontSize: 18, fontVariant: ['tabular-nums'] },
  add: { flexDirection: 'row', gap: 8, minHeight: 48, borderRadius: 24, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: fonts.bold },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  small: { fontFamily: fonts.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
  x: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
}));
