import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, fonts } from '@/theme/trackerTokens';

const MACRO_PATH = {
  protein: 'M15 3.5a5.5 5.5 0 015.5 5.5c0 3-2.6 5-5.6 5L11 17.9a2 2 0 11-2.8 1.2 2 2 0 11-1.3-2.8L10.8 12.4C10.6 7 12 3.5 15 3.5z',
  carbs: 'M12 21V9M12 9c-2.2-.8-3.4-3-3.2-5.5 2.2.4 3.4 2.6 3.2 5.5zM12 9c2.2-.8 3.4-3 3.2-5.5-2.2.4-3.4 2.6-3.2 5.5zM12 14.5c-2.4-.4-4-2.2-4.2-4.5 2.4.2 4 2 4.2 4.5zM12 14.5c2.4-.4 4-2.2 4.2-4.5-2.4.2-4 2-4.2 4.5z',
  fat: 'M12 3.5c3 3.8 6 7 6 10.5a6 6 0 01-12 0c0-3.5 3-6.7 6-10.5z',
} as const;

export type MacroKind = keyof typeof MACRO_PATH;

export const MACRO_COLOR: Record<MacroKind, string> = { protein: colors.protein, carbs: colors.carbs, fat: colors.fat };

// Protein and fat are filled shapes, carbs is a line drawing — as in the design.
export function MacroIcon({ kind, color, size }: { kind: MacroKind; color?: string; size: number }) {
  const c = color ?? MACRO_COLOR[kind];
  const line = kind === 'carbs';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={line ? 'none' : c} stroke={line ? c : 'none'} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d={MACRO_PATH[kind]} />
    </Svg>
  );
}

// "36g" with its icon in front.
export function MacroChip({ kind, g, size = 13, fontSize = 13 }: { kind: MacroKind; g: number; size?: number; fontSize?: number }) {
  return (
    <View style={styles.chip}>
      <MacroIcon kind={kind} size={size} />
      <Text style={[styles.text, { fontSize }]}>{Math.round(g)}g</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { fontFamily: fonts.regular, color: colors.text2 },
});
