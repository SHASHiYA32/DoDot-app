import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { cleanTag } from '../lib/mood';
import { colors, fonts, themed, type DiaryTheme } from '../theme';
import { Press } from './ui';

const MAX = 10;

export function TagChip({ tag, theme, on, onPress, onRemove }: { tag: string; theme: DiaryTheme; on?: boolean; onPress?: () => void; onRemove?: () => void }) {
  return (
    <Press label={onRemove ? `Remove tag ${tag}` : `Tag ${tag}`} onPress={onRemove ?? onPress ?? (() => {})}
      style={[s.chip, { borderColor: theme.line, backgroundColor: on || onRemove ? theme.accent : theme.card }]}>
      <Text style={[s.chipText, { color: on || onRemove ? '#fff' : theme.accent }]}>#{tag}</Text>
      {onRemove && <Ionicons name="close" size={14} color="#fff" />}
    </Press>
  );
}

/** Type a word and press space, comma or enter. Tap a suggestion to reuse an old tag. */
export function TagInput({ tags, onChange, suggestions, theme }: { tags: string[]; onChange: (t: string[]) => void; suggestions: string[]; theme: DiaryTheme }) {
  const [text, setText] = useState('');
  const add = (raw: string) => {
    const tag = cleanTag(raw);
    if (tag && !tags.includes(tag) && tags.length < MAX) onChange([...tags, tag]);
    setText('');
  };
  const left = suggestions.filter((t) => !tags.includes(t)).slice(0, 8);
  return (
    <View style={{ gap: 10 }}>
      <View style={s.wrap}>
        {tags.map((t) => <TagChip key={t} tag={t} theme={theme} onRemove={() => onChange(tags.filter((x) => x !== t))} />)}
        {tags.length < MAX && (
          <TextInput accessibilityLabel="Add hashtag" placeholder="#add tag" placeholderTextColor={theme.muted} value={text} maxLength={25}
            autoCapitalize="none" autoCorrect={false} returnKeyType="done" blurOnSubmit={false}
            onChangeText={(v) => (/[\s,#]$/.test(v) && cleanTag(v) ? add(v) : setText(v.replace(/[\s,]/g, '')))}
            onSubmitEditing={() => add(text)} onBlur={() => add(text)}
            style={[s.input, { color: theme.ink, borderColor: theme.line, backgroundColor: theme.card }]} />
        )}
      </View>
      {left.length > 0 && (
        <View style={s.wrap}>{left.map((t) => <TagChip key={t} tag={t} theme={theme} onPress={() => add(t)} />)}</View>
      )}
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1 },
  chipText: { fontFamily: fonts.bold, fontSize: 13 },
  input: { minHeight: 36, minWidth: 96, paddingHorizontal: 12, paddingVertical: 0, borderRadius: 18, borderWidth: 1, fontFamily: fonts.medium, fontSize: 13 },
}));
void colors;
