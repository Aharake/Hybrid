import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton, card } from '@/components/tracker/v2';
import { StarIcon, TrChevLeftIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useFoodStore } from '@/store/foodStore';
import { MEAL_LABEL, defaultPortion, portionMacros, stepFor, unitsFor, type PortionUnit } from '@/engine/nutrition';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const SOURCE_LABEL: Record<string, string> = { off: 'Open Food Facts', usda: 'USDA', fatsecret: 'FatSecret', nutritionix: 'Nutritionix', custom: 'My food', quick: 'Quick add', log: 'Recent' };
const UNIT_LABEL: Record<PortionUnit, string> = { g: 'g', serving: 'serving', oz: 'oz' };

// One food: pick the portion, see the macros, add it to the meal.
export function FoodItemScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { selected: item, meal, day, target, totalsFor, addEntry, toggleFavourite, isFavourite } = useFoodStore();
  const start = item ? defaultPortion(item) : { unit: 'g' as PortionUnit, qty: 100 };
  const [unit, setUnit] = useState<PortionUnit>(start.unit);
  const [qty, setQty] = useState<number>(start.qty);

  useEffect(() => {
    if (!item) navigation.goBack();
  }, [item, navigation]);
  if (!item) return null;

  const p = portionMacros(item, unit, qty);
  const eaten = totalsFor(day).kcal;
  const leftAfter = target ? target.kcal - eaten - p.macros.kcal : null;
  const fav = isFavourite(item);
  const step = stepFor(unit);
  const changeUnit = (u: PortionUnit) => {
    setUnit(u);
    setQty(u === 'g' ? (item.serving?.grams ? Math.round(item.serving.grams) : 100) : u === 'oz' ? 4 : 1);
  };
  const add = () => {
    addEntry({
      meal,
      name: item.name,
      brand: item.brand,
      amount: p.amount,
      grams: p.grams,
      kcal: p.macros.kcal,
      protein: p.macros.protein,
      carbs: p.macros.carbs,
      fat: p.macros.fat,
      source: item.source,
      sourceId: item.id.includes(':') ? item.id.split(':').slice(1).join(':') : item.id,
    });
    // Back to the Food tab (past Add food).
    navigation.pop(navigation.getState().routes.slice(-2)[0]?.name === 'AddFood' ? 2 : 1);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable style={styles.round} onPress={() => navigation.goBack()} accessibilityLabel="Back">
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Food details</Text>
        <Pressable style={styles.round} onPress={() => toggleFavourite(item)} accessibilityLabel={fav ? 'Remove from favourites' : 'Add to favourites'}>
          <StarIcon size={17} color={fav ? colors.amber : colors.muted} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.sub}>{[item.brand, SOURCE_LABEL[item.source] ?? item.source].filter(Boolean).join(' · ')}</Text>
        </View>

        <View style={[card, styles.hero]}>
          <Text style={styles.kcal}>
            {p.macros.kcal} <Text style={styles.kcalUnit}>kcal · {p.amount}</Text>
          </Text>
          {leftAfter !== null && <Text style={styles.after}>After this: {leftAfter >= 0 ? `${Math.round(leftAfter).toLocaleString('en-GB')} kcal left` : `${Math.round(-leftAfter).toLocaleString('en-GB')} kcal over`}</Text>}
          <View style={styles.macroRow}>
            <Macro v={p.macros.protein} l="Protein" c={colors.protein} />
            <Macro v={p.macros.carbs} l="Carbs" c={colors.carbs} />
            <Macro v={p.macros.fat} l="Fat" c={colors.fat} />
          </View>
        </View>

        <Text style={styles.overline}>Portion</Text>
        <View style={[card, styles.portion]}>
          <Pressable style={styles.stepBtn} onPress={() => setQty((v) => Math.max(step, Math.round((v - step) * 10) / 10))} accessibilityLabel="Less">
            <Text style={styles.stepText}>−</Text>
          </Pressable>
          <Text style={styles.qty}>
            {qty} {UNIT_LABEL[unit]}
          </Text>
          <Pressable style={styles.stepBtn} onPress={() => setQty((v) => Math.round((v + step) * 10) / 10)} accessibilityLabel="More">
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        </View>
        <View style={styles.units}>
          {unitsFor(item).map((u) => (
            <Pressable key={u} onPress={() => changeUnit(u)} style={[styles.unit, unit === u && styles.unitOn]}>
              <Text style={[styles.unitText, unit === u && styles.unitTextOn]}>{u === 'serving' && item.serving ? item.serving.label : UNIT_LABEL[u]}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton label={`Add to ${MEAL_LABEL[meal].toLowerCase()}`} onPress={add} />
      </View>
    </SafeAreaView>
  );
}

function Macro({ v, l, c }: { v: number; l: string; c: string }) {
  return (
    <View style={styles.macro}>
      <Text style={[styles.macroV, { color: c }]}>{Math.round(v)}g</Text>
      <Text style={styles.macroL}>{l}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  scroll: { padding: 16, gap: 12 },
  name: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.8, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 13, color: colors.subtle, marginTop: 4 },
  hero: { padding: 18, gap: 8, borderRadius: 24 },
  kcal: { fontFamily: fonts.bold, fontSize: 40, letterSpacing: -1.2, color: colors.text },
  kcalUnit: { fontFamily: fonts.medium, fontSize: 15, color: colors.muted },
  after: { fontFamily: fonts.medium, fontSize: 13, color: colors.text2 },
  macroRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  macro: { flex: 1, backgroundColor: colors.raised, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  macroV: { fontFamily: fonts.bold, fontSize: 20 },
  macroL: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.muted, marginTop: 2 },
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.muted, marginTop: 6, paddingHorizontal: 4 },
  portion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10 },
  stepBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: fonts.semiBold, fontSize: 24, color: colors.text, marginTop: -2 },
  qty: { fontFamily: fonts.bold, fontSize: 22, color: colors.text },
  units: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  unit: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: colors.raised, justifyContent: 'center' },
  unitOn: { backgroundColor: colors.text },
  unitText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  unitTextOn: { color: colors.onLight, fontFamily: fonts.semiBold },
  footer: { paddingHorizontal: 16, paddingBottom: 8, paddingTop: 8 },
});
