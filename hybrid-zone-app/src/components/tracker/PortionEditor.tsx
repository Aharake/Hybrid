import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts } from '@/theme/trackerTokens';
import { scaledAmount, stepFactor, MAX_FACTOR, MIN_FACTOR } from '@/engine/portion';

// Change how much was eaten: − and + step the amount ("3 fries" → "4 fries"), or type the
// weight. The parent keeps the factor and scales the calories and macros by it.
export function PortionEditor({ amount, grams, factor, onFactor }: { amount: string; grams: number | null; factor: number; onFactor: (f: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const weight = grams && grams > 0 ? Math.round(grams * factor) : null;
  return (
    <View style={styles.wrap}>
      <View style={styles.stepper}>
        <Pressable style={styles.btn} onPress={() => onFactor(stepFactor(amount, factor, -1))} hitSlop={8} accessibilityRole="button" accessibilityLabel="Less">
          <Text style={styles.glyph}>−</Text>
        </Pressable>
        <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
          {scaledAmount(amount, factor)}
        </Text>
        <Pressable style={styles.btn} onPress={() => onFactor(stepFactor(amount, factor, 1))} hitSlop={8} accessibilityRole="button" accessibilityLabel="More">
          <Text style={styles.glyph}>+</Text>
        </Pressable>
      </View>
      {weight !== null && (
        <View style={styles.gramRow}>
          <Text style={styles.gramLabel}>Weight</Text>
          <TextInput
            style={styles.gramInput}
            keyboardType="numeric"
            value={typed ?? String(weight)}
            onChangeText={(v) => {
              setTyped(v);
              const n = parseFloat(v.replace(',', '.'));
              if (Number.isFinite(n) && n > 0) onFactor(Math.min(MAX_FACTOR, Math.max(MIN_FACTOR, n / (grams as number))));
            }}
            onBlur={() => setTyped(null)}
            selectTextOnFocus
            accessibilityLabel="Weight in grams"
          />
          <Text style={styles.gramLabel}>g</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.raised, borderRadius: 20, padding: 6 },
  btn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontFamily: fonts.medium, fontSize: 24, color: colors.text, marginTop: -2 },
  amount: { flex: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: 20, color: colors.text, paddingHorizontal: 8 },
  gramRow: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center' },
  gramLabel: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  gramInput: { minWidth: 72, height: 38, borderRadius: 12, backgroundColor: colors.raised, textAlign: 'center', fontFamily: fonts.semiBold, fontSize: 16, color: colors.text, paddingHorizontal: 10 },
});
