import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton, Ring, card } from '@/components/tracker/v2';
import { StarIcon, TrFlameIcon, TrCheckIcon, XIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useFoodStore } from '@/store/foodStore';
import { MEAL_LABEL, defaultPortion, portionMacros, stepFor, unitsFor, type PortionUnit } from '@/engine/nutrition';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const SOURCE_LABEL: Record<string, string> = { off: 'Open Food Facts', usda: 'USDA', fatsecret: 'FatSecret', nutritionix: 'Nutritionix', custom: 'My food', quick: 'Quick add', log: 'Recent', meal: 'My meal', recipe: 'Recipe' };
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
        <Pressable style={styles.round} onPress={() => navigation.goBack()} accessibilityLabel="Close">
          <XIcon size={14} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Food details</Text>
        <Pressable style={styles.round} onPress={() => toggleFavourite(item)} accessibilityLabel={fav ? 'Remove from favourites' : 'Add to favourites'}>
          <StarIcon size={17} color={fav ? colors.amber : colors.muted} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={{ paddingHorizontal: 4 }}>
          <Text style={styles.name}>{item.name}</Text>
          <View style={styles.subRow}>
            {(item.source === 'usda' || item.source === 'nutritionix' || item.source === 'fatsecret') && (
              <View style={styles.verified}>
                <TrCheckIcon size={9} color={colors.text} />
              </View>
            )}
            <Text style={styles.sub}>
              {[(item.source === 'usda' || item.source === 'nutritionix' || item.source === 'fatsecret') && 'Verified', item.brand, item.kind === 'generic' ? 'Generic' : SOURCE_LABEL[item.source] ?? item.source].filter(Boolean).join(' · ')}
            </Text>
          </View>
        </View>

        <View style={[card, styles.hero]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.kcal}>{p.macros.kcal}</Text>
            <Text style={styles.kcalUnit}>kcal · {p.amount}</Text>
            {leftAfter !== null && <Text style={styles.after}>After this: {leftAfter >= 0 ? `${Math.round(leftAfter).toLocaleString('en-GB')} kcal left` : `${Math.round(-leftAfter).toLocaleString('en-GB')} kcal over`}</Text>}
          </View>
          <Ring size={96} stroke={9} progress={target ? p.macros.kcal / Math.max(1, target.kcal - eaten) : 0}>
            <View style={styles.flame}>
              <TrFlameIcon size={19} color={colors.text} />
            </View>
          </Ring>
        </View>
        <View style={styles.macroRow}>
          <Macro v={p.macros.protein} of={target?.protein} l="Protein" c={colors.protein} />
          <Macro v={p.macros.carbs} of={target?.carbs} l="Carbs" c={colors.carbs} />
          <Macro v={p.macros.fat} of={target?.fat} l="Fat" c={colors.fat} />
        </View>

        <View style={[card, styles.portionCard]}>
          <Text style={styles.portionTitle}>Portion</Text>
          <View style={styles.portion}>
            <Pressable style={styles.stepBtn} onPress={() => setQty((v) => Math.max(step, Math.round((v - step) * 10) / 10))} accessibilityLabel="Less">
              <Text style={styles.stepText}>−</Text>
            </Pressable>
            <View style={styles.qtyRow}>
              <Text style={styles.qty}>{qty}</Text>
              <Text style={styles.qtyUnit}>{UNIT_LABEL[unit]}</Text>
            </View>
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
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <PrimaryButton height={56} label={`Add to ${MEAL_LABEL[meal].toLowerCase()}`} onPress={add} />
      </View>
    </SafeAreaView>
  );
}

function Macro({ v, of, l, c }: { v: number; of?: number; l: string; c: string }) {
  return (
    <View style={styles.macro}>
      <Ring size={64} stroke={6} progress={of ? v / of : 0} color={c}>
        <Text style={styles.macroV}>{Math.round(v)}g</Text>
      </Ring>
      <Text style={styles.macroL}>{l}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  scroll: { padding: 16, gap: 12 },
  name: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.5, color: colors.text },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  verified: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.running, alignItems: 'center', justifyContent: 'center' },
  sub: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  hero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 18, borderRadius: 24 },
  kcal: { fontFamily: fonts.bold, fontSize: 44, lineHeight: 46, letterSpacing: -1.8, color: colors.text },
  kcalUnit: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  after: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 6 },
  flame: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  macroRow: { flexDirection: 'row', gap: 6 },
  macro: { flex: 1, alignItems: 'center', gap: 6 },
  macroV: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  macroL: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  portionCard: { padding: 16, gap: 12, borderRadius: 24 },
  portionTitle: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  portion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: fonts.regular, fontSize: 22, color: colors.text, marginTop: -2 },
  qtyRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  qty: { fontFamily: fonts.bold, fontSize: 34, color: colors.text },
  qtyUnit: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  units: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', backgroundColor: colors.bg, borderRadius: 18, padding: 3, alignSelf: 'center' },
  unit: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 15 },
  unitOn: { backgroundColor: colors.text },
  unitText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.muted },
  unitTextOn: { color: colors.onLight },
  footer: { paddingHorizontal: 16, paddingBottom: 8, paddingTop: 8 },
});
