import { Ionicons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import * as Crypto from 'expo-crypto';
import type { Drawing, Stroke } from '../lib/diary';
import { colors, fonts, themed } from '../theme';
import { Alert, DialogHost } from './Dialog';
import { Press } from './ui';

export const PAPER = '#FFFDF8';
const inks = ['#1F2233', '#E5484D', '#F76B15', '#F5C400', '#30A46C', '#3E63DD', '#8E4EC6', '#E93D82'];
const sizes = [3, 7, 14];
const MAX_CHARS = 120_000; // keeps an entry small enough to sync quickly

/** A saved drawing, drawn small. */
export function DrawingView({ drawing, width }: { drawing: Drawing; width: number }) {
  const height = (width * drawing.h) / drawing.w;
  return (
    <View style={{ width, height, borderRadius: 14, overflow: 'hidden', backgroundColor: PAPER }}>
      <Svg width={width} height={height} viewBox={`0 0 ${drawing.w} ${drawing.h}`}>
        {drawing.strokes.map((st, i) => <Path key={i} d={st.d} stroke={st.c} strokeWidth={st.w} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
      </Svg>
    </View>
  );
}

const length = (strokes: Stroke[]) => strokes.reduce((n, s) => n + s.d.length, 0);

/** Full-screen drawing pad. Strokes are kept as shapes, so the drawing is encrypted with the entry. */
export function DrawingPad({ initial, onSave, onClose }: { initial: Drawing | null; onSave: (d: Drawing) => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [strokes, setStrokes] = useState<Stroke[]>(initial?.strokes ?? []);
  const [live, setLive] = useState<Stroke | null>(null);
  const [ink, setInk] = useState(inks[0]);
  const [size, setSize] = useState(sizes[1]);
  const [eraser, setEraser] = useState(false);
  const current = useRef<Stroke | null>(null);
  const last = useRef({ x: 0, y: 0 });
  const drawing = useRef({ w: initial?.w ?? 0, h: initial?.h ?? 0 });

  const begin = (x: number, y: number) => {
    last.current = { x, y };
    const w = eraser ? size * 2.2 : size;
    current.current = { c: eraser ? PAPER : ink, w, d: `M${x.toFixed(1)} ${y.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}` };
    setLive(current.current);
  };
  const move = (x: number, y: number) => {
    if (!current.current || Math.hypot(x - last.current.x, y - last.current.y) < 2.5) return; // fewer points, smaller entry
    last.current = { x, y };
    current.current = { ...current.current, d: `${current.current.d}L${x.toFixed(1)} ${y.toFixed(1)}` };
    setLive(current.current);
  };
  const end = () => {
    const done = current.current;
    current.current = null;
    setLive(null);
    if (!done) return;
    if (length(strokes) + done.d.length > MAX_CHARS) return Alert.alert('Page is full', 'Start a new drawing to keep going.');
    setStrokes((s) => [...s, done]);
  };

  const pan = Gesture.Pan().runOnJS(true).minDistance(0).maxPointers(1)
    .onBegin((e) => begin(e.x, e.y)).onUpdate((e) => move(e.x, e.y)).onFinalize(end);

  const save = () => {
    if (!strokes.length) return onClose();
    onSave({ id: initial?.id ?? Crypto.randomUUID(), w: drawing.current.w || box.w, h: drawing.current.h || box.h, strokes });
    onClose();
  };
  const close = () => {
    if (strokes.length === (initial?.strokes.length ?? 0)) return onClose();
    Alert.alert('Discard drawing?', undefined, [{ text: 'Keep drawing', style: 'cancel' }, { text: 'Discard', style: 'destructive', onPress: onClose }]);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={[s.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }]}>
        <View style={s.bar}>
          <Press label="Close drawing" onPress={close} style={s.round}><Ionicons name="close" size={22} color={colors.ink} /></Press>
          <Text style={s.title}>Draw</Text>
          <Press label="Undo" onPress={() => setStrokes((x) => x.slice(0, -1))} disabled={!strokes.length} style={s.round}><Ionicons name="arrow-undo" size={20} color={colors.ink} /></Press>
          <Press label="Clear all" onPress={() => strokes.length && Alert.alert('Clear the page?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Clear', style: 'destructive', onPress: () => setStrokes([]) }])} disabled={!strokes.length} style={s.round}><Ionicons name="trash-outline" size={20} color={colors.ink} /></Press>
          <Press label="Save drawing" onPress={save} style={s.done}><Text style={s.doneText}>Done</Text></Press>
        </View>
        <GestureDetector gesture={pan}>
          <View style={s.paper} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setBox({ w: width, h: height }); if (!drawing.current.w) drawing.current = { w: width, h: height }; }}>
            <Svg width="100%" height="100%" viewBox={`0 0 ${drawing.current.w || box.w || 1} ${drawing.current.h || box.h || 1}`}>
              {[...strokes, ...(live ? [live] : [])].map((st, i) => <Path key={i} d={st.d} stroke={st.c} strokeWidth={st.w} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
            </Svg>
          </View>
        </GestureDetector>
        <View style={s.tools}>
          <View style={s.row}>
            {inks.map((c) => (
              <Press key={c} label={`Colour ${c}`} onPress={() => { setInk(c); setEraser(false); }} style={[s.swatch, { backgroundColor: c }, !eraser && ink === c && s.picked]}>{null}</Press>
            ))}
          </View>
          <View style={s.row}>
            {sizes.map((n) => (
              <Press key={n} label={`Brush size ${n}`} onPress={() => setSize(n)} style={[s.size, size === n && { borderColor: colors.accent }]}>
                <View style={{ width: n + 4, height: n + 4, borderRadius: n, backgroundColor: colors.ink }} />
              </Press>
            ))}
            <Press label="Eraser" onPress={() => setEraser(!eraser)} style={[s.eraser, eraser && { backgroundColor: colors.accent }]}>
              <Ionicons name="remove-circle-outline" size={20} color={eraser ? '#fff' : colors.ink} /><Text style={[s.eraserText, eraser && { color: '#fff' }]}>Eraser</Text>
            </Press>
          </View>
        </View>
        <DialogHost />
      </GestureHandlerRootView>
    </Modal>
  );
}

const s = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper, paddingHorizontal: 16, gap: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: fonts.title, fontSize: 22, color: colors.ink, letterSpacing: -0.4 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  done: { height: 44, paddingHorizontal: 20, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: '#fff', fontFamily: fonts.bold },
  paper: { flex: 1, borderRadius: 24, overflow: 'hidden', backgroundColor: PAPER, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  tools: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: 'transparent' },
  picked: { borderColor: colors.ink, transform: [{ scale: 1.15 }] },
  size: { width: 48, height: 44, borderRadius: 22, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  eraser: { flexDirection: 'row', gap: 6, height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', marginLeft: 'auto' },
  eraserText: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
}));
