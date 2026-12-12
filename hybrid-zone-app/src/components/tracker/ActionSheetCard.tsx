import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/theme/trackerTokens';

export interface SheetAction {
  label: string;
  icon: React.ReactNode;
  danger?: boolean;
  onPress: () => void;
}

// A floating list of actions for one thing (an exercise, say): its name on top, one row per
// action, and a separate Cancel card under it.
export function ActionSheetCard({
  visible,
  title,
  subtitle,
  actions,
  onCancel,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  actions: SheetAction[];
  onCancel: () => void;
}) {
  if (!visible) return null;
  return (
    <View style={styles.scrim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel="Close" />
      <View style={styles.wrap}>
        <View style={styles.card}>
          <View style={styles.head}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {!!subtitle && <Text style={styles.sub}>{subtitle}</Text>}
          </View>
          {actions.map((a) => (
            <Pressable key={a.label} style={styles.row} onPress={a.onPress} accessibilityRole="button">
              <View style={styles.icon}>{a.icon}</View>
              <Text style={[styles.label, a.danger && styles.danger]}>{a.label}</Text>
            </Pressable>
          ))}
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
  card: { backgroundColor: colors.raised, borderRadius: 32, overflow: 'hidden' },
  head: { paddingHorizontal: 22, paddingTop: 20, paddingBottom: 16, gap: 2 },
  title: { fontFamily: fonts.semiBold, fontSize: 22, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 22, height: 62, borderTopWidth: 1, borderTopColor: colors.line },
  icon: { width: 28, alignItems: 'center' },
  label: { fontFamily: fonts.medium, fontSize: 20, color: colors.text },
  danger: { color: '#ff6b6b' },
  cancel: { height: 62, borderRadius: 31, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontFamily: fonts.semiBold, fontSize: 19, color: colors.text },
});
