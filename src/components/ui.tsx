import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { colors, fonts, themed } from '../theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Press({ children, onPress, style, disabled, label }: {
  children: ReactNode; onPress: () => void; style?: StyleProp<ViewStyle>; disabled?: boolean; label?: string;
}) {
  const [down, setDown] = useState(false);
  return (
    <AnimatedPressable
      accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={6}
      onPressIn={() => setDown(true)} onPressOut={() => setDown(false)} onPress={onPress}
      style={[style, { transform: [{ scale: down ? 0.97 : 1 }], opacity: disabled ? 0.5 : 1, transitionProperty: 'transform', transitionDuration: 120 }]}>
      {children}
    </AnimatedPressable>
  );
}

export function Button({ title, onPress, busy, color = colors.solid, textColor = colors.onSolid, style }: {
  title: string; onPress: () => void; busy?: boolean; color?: string; textColor?: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Press disabled={busy} style={[styles.button, { backgroundColor: color }, style]}
      onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onPress(); }}>
      {busy ? <ActivityIndicator color={textColor} /> : <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>}
    </Press>
  );
}

export function Field({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} autoCapitalize="none" {...props} style={[styles.field, style]} />;
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.title, style]}>{children}</Text>;
}

export const styles = themed(() => StyleSheet.create({
  button: { minHeight: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  buttonText: { fontFamily: fonts.bold, fontSize: 15, letterSpacing: 0.1 },
  field: { minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 16, fontFamily: fonts.medium, fontSize: 15, color: colors.ink },
  title: { fontFamily: fonts.title, fontSize: 30, letterSpacing: -0.8, color: colors.ink },
}));
