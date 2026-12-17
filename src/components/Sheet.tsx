import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, themed } from '../theme';
import { DialogHost } from './Dialog';

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior="padding">
        <Pressable style={s.shade} onPress={onClose} accessibilityLabel="Close" />
        <View style={s.sheet}>
          <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: insets.bottom + 22, gap: 12 }} keyboardShouldPersistTaps="handled">
            <View style={s.grip} />
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
      <DialogHost />
    </Modal>
  );
}

const s = themed(() => StyleSheet.create({
  shade: { ...StyleSheet.absoluteFill, backgroundColor: '#17132A80' },
  sheet: { backgroundColor: colors.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32, maxHeight: '90%' },
  grip: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, backgroundColor: colors.line },
}));
