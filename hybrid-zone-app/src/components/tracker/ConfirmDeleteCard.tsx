import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TrTrashIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';

// "Delete X?": a card that floats over the screen with a red delete button and a separate
// Cancel card under it.
export function ConfirmDeleteCard({
  visible,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!visible) return null;
  return (
    <View style={styles.scrim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Cancel" />
      <View style={styles.wrap}>
        <View style={styles.card}>
          <View style={styles.ico}>
            <TrTrashIcon size={24} color={colors.red} />
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <Pressable style={styles.danger} onPress={onConfirm} accessibilityRole="button">
            <Text style={styles.dangerText}>{confirmLabel}</Text>
          </Pressable>
        </View>
        <Pressable style={styles.cancel} onPress={onCancel} accessibilityRole="button">
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', zIndex: 80 },
  wrap: { paddingHorizontal: 10, paddingBottom: 14, gap: 8 },
  card: { backgroundColor: colors.raised, borderRadius: 32, padding: 24, alignItems: 'center', gap: 10 },
  ico: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(248,113,113,0.16)', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  title: { fontFamily: fonts.bold, fontSize: 22, color: colors.text, textAlign: 'center' },
  message: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center', marginBottom: 8 },
  danger: { alignSelf: 'stretch', height: 56, borderRadius: 28, backgroundColor: '#ff6b6b', alignItems: 'center', justifyContent: 'center' },
  dangerText: { fontFamily: fonts.bold, fontSize: 17, color: '#1a0a0a' },
  cancel: { height: 56, borderRadius: 28, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
});
