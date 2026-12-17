// One design language, two modes. `colors` always returns the current mode's value.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';

const light = {
  paper: '#F4F5FA', card: '#FFFFFF', ink: '#0F1226', muted: '#6A6E86', line: '#E4E6F0',
  solid: '#0F1226', onSolid: '#FFFFFF',            // buttons
  deep: '#15172D', onDeep: '#FFFFFF', deepMuted: '#A9ADC8', // hero cards, tab bar, menu
  soft: '#EEEBFF',                                  // quiet accent background
  accent: '#6E56FF', violet: '#6E56FF', hot: '#FF5A3C',
  mint: '#12B886', sun: '#FF9F43', danger: '#E5484D',
};
const dark: typeof light = {
  paper: '#0A0B12', card: '#151724', ink: '#F3F4FB', muted: '#959AB3', line: '#262A3C',
  solid: '#F3F4FB', onSolid: '#0F1226',
  deep: '#1D2037', onDeep: '#FFFFFF', deepMuted: '#A9ADC8',
  soft: '#24204A',
  accent: '#7C67FF', violet: '#7C67FF', hot: '#FF6B4D',
  mint: '#2FD0A0', sun: '#FFAA5C', danger: '#FF6369',
};
export type Palette = typeof light;

let setting: ThemeMode = 'system';
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const resolve = (): 'light' | 'dark' => (setting === 'system' ? (Appearance.getColorScheme() === 'dark' ? 'dark' : 'light') : setting);
export const isDark = () => resolve() === 'dark';
Appearance.addChangeListener(() => { if (setting === 'system') notify(); });

/** Read at render time, so a mode change shows up as soon as the tree re-renders. */
export const colors = new Proxy(light, { get: (_, key) => (isDark() ? dark : light)[key as keyof Palette] }) as Palette;

/** Re-renders the component that calls it whenever the mode changes. */
export const useThemeMode = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, resolve, resolve);
export const getThemeSetting = () => setting;
export async function loadThemeSetting() {
  try {
    const saved = await AsyncStorage.getItem('dodot.mode');
    if (saved === 'light' || saved === 'dark' || saved === 'system') { setting = saved; notify(); }
  } catch { /* keep following the system */ }
}
export function setThemeSetting(mode: ThemeMode) {
  setting = mode;
  notify();
  AsyncStorage.setItem('dodot.mode', mode).catch(() => {});
}

/** StyleSheet that is rebuilt once per mode, so `colors` inside it stays current. */
export function themed<T extends object>(make: () => T): T {
  let cache: { key: string; value: T } | null = null;
  const current = () => {
    const key = resolve();
    if (!cache || cache.key !== key) cache = { key, value: make() };
    return cache.value;
  };
  return new Proxy({} as T, { get: (_, key) => (current() as Record<string | symbol, unknown>)[key] });
}

export const fonts = {
  title: 'PlusJakartaSans_800ExtraBold', body: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium', semi: 'PlusJakartaSans_600SemiBold', bold: 'PlusJakartaSans_700Bold',
};

export type DiaryTheme = { id: string; name: string; bg: string; card: string; ink: string; muted: string; accent: string; line: string; florals?: boolean };

export const diaryThemes: DiaryTheme[] = [
  { id: 'girlish', name: 'Blossom (girlish)', bg: '#FFEAF2', card: '#FFFFFFE6', ink: '#4A1733', muted: '#8E5573', accent: '#D6336C', line: '#F6C6DA', florals: true },
  { id: 'midnight', name: 'Midnight (mens)', bg: '#0E1A2B', card: '#18283F', ink: '#EDF3FF', muted: '#9DB0CC', accent: '#4C9BFF', line: '#2A3D5C' },
  { id: 'graphite', name: 'Graphite (mens)', bg: '#18181B', card: '#27272A', ink: '#FAFAFA', muted: '#A1A1AA', accent: '#F59E0B', line: '#3F3F46' },
  { id: 'forest', name: 'Forest (mens)', bg: '#10241C', card: '#1B362B', ink: '#ECFDF5', muted: '#9CC4B2', accent: '#34D399', line: '#2C5041' },
];
