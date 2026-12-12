import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Sheet } from './Sheet';
import { PortionEditor } from './PortionEditor';
import { PrimaryButton } from './v2';
import { colors, fonts } from '@/theme/trackerTokens';
import type { FoodLogEntry, Meal } from '@/api/food';
import { useFoodStore } from '@/store/foodStore';
import { MEAL_LABEL } from '@/engine/nutrition';
import { scaledAmount } from '@/engine/portion';

const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const round1 = (n: number) => Math.round(n * 10) / 10;

// Tap something you've logged to change how much of it you had (or which meal it was).
export function EditEntrySheet({ entry, onClose }: { entry: FoodLogEntry | null; onClose: () => void }) {
  const updateEntry = useFoodStore((s) => s.updateEntry);
  const [factor, setFactor] = useState(1);
  const [meal, setMeal] = useState<Meal>('snack');

  useEffect(() => {
    if (entry) {
      setFactor(1);
      setMeal(entry.meal);
    }
  }, [entry?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!entry) return null;
  const kcal = Math.round(entry.kcal * factor);
  const protein = round1(entry.protein * factor);
  const carbs = round1(entry.carbs * factor);
  const fat = round1(entry.fat * factor);

  const save = () => {
    updateEntry(entry.id, {
      meal,
      amount: scaledAmount(entry.amount, factor),
      grams: entry.grams ? round1(entry.grams * factor) : entry.grams,
      kcal,
      protein,
      carbs,
      fat,
    });
    onClose();
  };

  return (
    <Sheet visible onClose={onClose} title="Edit portion" zIndex={60} footer={<PrimaryButton height={54} label="Save" onPress={save} />}>
      <View style={{ gap: 2 }}>
        <Text style={styles.name} numberOfLines={2}>
          {entry.name}
        </Text>
        {!!entry.brand && <Text style={styles.sub}>{entry.brand}</Text>}
      </View>
      <PortionEditor amount={entry.amount} grams={entry.grams} factor={factor} onFactor={setFactor} />
      <View style={styles.macros}>
        <Macro label="kcal" value={String(kcal)} />
        <Macro label="Protein" value={`${protein} g`} />
        <Macro label="Carbs" value={`${carbs} g`} />
        <Macro label="Fat" value={`${fat} g`} />
      </View>
      <View style={styles.chips}>
        {MEALS.map((m) => (
          <Pressable key={m} style={[styles.chip, meal === m && styles.chipOn]} onPress={() => setMeal(m)} accessibilityRole="radio" accessibilityState={{ selected: meal === m }}>
            <Text style={[styles.chipText, meal === m && styles.chipTextOn]}>{MEAL_LABEL[m]}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

function Macro({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.macro}>
      <Text style={styles.macroValue}>{value}</Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  name: { fontFamily: fonts.bold, fontSize: 20, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  macros: { flexDirection: 'row', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, paddingVertical: 14 },
  macro: { flex: 1, alignItems: 'center', gap: 2 },
  macroValue: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  macroLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 999, backgroundColor: colors.raised },
  chipOn: { backgroundColor: colors.text },
  chipText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  chipTextOn: { color: colors.onLight },
});
