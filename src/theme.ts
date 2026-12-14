export const colors = {
  paper: '#F4F2F8', card: '#FFFFFF', ink: '#17132A', muted: '#6F6A86', line: '#E6E2EF',
  accent: '#FF5A3C', violet: '#6B4EFF', mint: '#12B886', sun: '#FFB020', danger: '#D92D20',
};
export const fonts = {
  title: 'Fraunces_600SemiBold', body: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium', bold: 'PlusJakartaSans_700Bold',
};

export type DiaryTheme = { id: string; name: string; bg: string; card: string; ink: string; muted: string; accent: string; line: string; florals?: boolean };

export const diaryThemes: DiaryTheme[] = [
  { id: 'girlish', name: 'Blossom (girlish)', bg: '#FFEAF2', card: '#FFFFFFE6', ink: '#4A1733', muted: '#8E5573', accent: '#D6336C', line: '#F6C6DA', florals: true },
  { id: 'midnight', name: 'Midnight (mens)', bg: '#0E1A2B', card: '#18283F', ink: '#EDF3FF', muted: '#9DB0CC', accent: '#4C9BFF', line: '#2A3D5C' },
  { id: 'graphite', name: 'Graphite (mens)', bg: '#18181B', card: '#27272A', ink: '#FAFAFA', muted: '#A1A1AA', accent: '#F59E0B', line: '#3F3F46' },
  { id: 'forest', name: 'Forest (mens)', bg: '#10241C', card: '#1B362B', ink: '#ECFDF5', muted: '#9CC4B2', accent: '#34D399', line: '#2C5041' },
];
