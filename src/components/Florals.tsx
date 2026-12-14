// Butterflies and flowers at 50% opacity, drawn as vectors (no image files needed).
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

function Flower({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {[0, 72, 144, 216, 288].map((a) => (
        <G key={a} rotation={a} origin="50, 50"><Ellipse cx="50" cy="24" rx="17" ry="24" fill={color} /></G>
      ))}
      <Circle cx="50" cy="50" r="13" fill="#FFC53D" />
    </Svg>
  );
}

function Butterfly({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M48 48C38 14 4 10 8 36c2 16 22 20 40 14zM52 48C62 14 96 10 92 36c-2 16-22 20-40 14z" fill={color} />
      <Path d="M48 54C24 52 14 74 28 84c12 8 20-10 20-28zM52 54c24-2 34 20 20 30-12 8-20-10-20-28z" fill={color} opacity={0.75} />
      <Path d="M50 34v42M50 36c-3-10-8-14-13-15M50 36c3-10 8-14 13-15" stroke="#4A1733" strokeWidth="3" strokeLinecap="round" fill="none" />
    </Svg>
  );
}

const pieces = [
  { kind: 'b', x: 0.72, y: 0.07, size: 62, color: '#E8590C' },
  { kind: 'f', x: -0.05, y: 0.18, size: 90, color: '#F06595' },
  { kind: 'f', x: 0.8, y: 0.36, size: 76, color: '#B197FC' },
  { kind: 'b', x: 0.08, y: 0.52, size: 54, color: '#7950F2' },
  { kind: 'f', x: 0.66, y: 0.68, size: 110, color: '#FF8787' },
  { kind: 'b', x: 0.45, y: 0.83, size: 48, color: '#D6336C' },
  { kind: 'f', x: 0.02, y: 0.77, size: 66, color: '#F783AC' },
] as const;

function Drift({ i, butterfly, children }: { i: number; butterfly: boolean; children: React.ReactNode }) {
  const t = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!reduced) t.set(withDelay(i * 250, withRepeat(withTiming(1, { duration: 3200 + i * 300, easing: Easing.inOut(Easing.sin) }), -1, true)));
    return () => cancelAnimation(t);
  }, [i, reduced, t]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: -14 * t.get() },
      { translateX: butterfly ? 10 * t.get() : 0 },
      { rotate: `${(butterfly ? 14 : 22) * t.get() - 8}deg` },
    ],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

export function Florals() {
  const { width, height } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: 0.5 }]}>
      {pieces.map((p, i) => (
        <View key={i} style={{ position: 'absolute', left: p.x * width, top: p.y * height }}>
          <Drift i={i} butterfly={p.kind === 'b'}>
            {p.kind === 'b' ? <Butterfly size={p.size} color={p.color} /> : <Flower size={p.size} color={p.color} />}
          </Drift>
        </View>
      ))}
    </View>
  );
}
