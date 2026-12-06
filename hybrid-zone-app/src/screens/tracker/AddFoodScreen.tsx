import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Sheet } from '@/components/tracker/Sheet';
import { PrimaryButton, card } from '@/components/tracker/v2';
import { TrChevDownIcon, TrChevLeftIcon, TrPlusIcon, StarIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useFoodStore } from '@/store/foodStore';
import { searchFoods, type FoodItem, type FoodKind, type Meal } from '@/api/food';
import { MEAL_LABEL, defaultPortion, portionMacros } from '@/engine/nutrition';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

type Filter = 'all' | FoodKind;
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'generic', label: 'Generic' },
  { id: 'brand', label: 'Brands' },
  { id: 'restaurant', label: 'Restaurants' },
];
const LIBRARY = ['Recent', 'Favourites', 'My foods'] as const;
const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];

// Add food: search every database at once, or pick from Recent / Favourites / My foods,
// scan a barcode, or quick-add just the calories.
export function AddFoodScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { meal, setMeal, setSelected, recentFoods, saved, addEntry, addCustomFood, ensure } = useFoodStore();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [tab, setTab] = useState<(typeof LIBRARY)[number]>('Recent');
  const [results, setResults] = useState<FoodItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    ensure().catch(() => {});
  }, [ensure]);

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setResults(null);
      setError(null);
      return;
    }
    const id = ++reqId.current;
    setLoading(true);
    const t = setTimeout(() => {
      searchFoods(query, filter)
        .then((r) => {
          if (id !== reqId.current) return;
          setResults(r.items);
          setError(null);
        })
        .catch((e) => {
          if (id !== reqId.current) return;
          setError(e instanceof TypeError ? 'No connection — search needs the internet. Your recent and saved foods still work.' : 'Search failed. Try again.');
          setResults([]);
        })
        .finally(() => id === reqId.current && setLoading(false));
    }, 350);
    return () => clearTimeout(t);
  }, [q, filter]);

  const open = (item: FoodItem) => {
    setSelected(item);
    navigation.navigate('FoodItem');
  };

  const library: FoodItem[] =
    tab === 'Recent' ? recentFoods() : saved.filter((r) => r.kind === (tab === 'Favourites' ? 'favourite' : 'custom')).map((r) => r.food);

  const cycleMeal = () => setMeal(MEALS[(MEALS.indexOf(meal) + 1) % MEALS.length]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.top}>
        <Pressable style={styles.back} onPress={() => navigation.goBack()} accessibilityLabel="Back">
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>Add food</Text>
        </View>
        <Pressable style={styles.mealChip} onPress={cycleMeal} accessibilityLabel={`Adding to ${MEAL_LABEL[meal]}, tap to change`}>
          <Text style={styles.mealText}>{MEAL_LABEL[meal]}</Text>
          <TrChevDownIcon size={12} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.searchWrap}>
        <TextInput
          style={styles.search}
          value={q}
          onChangeText={setQ}
          placeholder="Search foods & brands"
          placeholderTextColor={colors.subtle}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {results === null ? (
          <>
            <View style={styles.quickRow}>
              <Pressable style={[card, styles.quick]} onPress={() => navigation.navigate('BarcodeScan')}>
                <Text style={styles.quickTitle}>Scan barcode</Text>
                <Text style={styles.quickSub}>Packaged food</Text>
              </Pressable>
              <Pressable style={[card, styles.quick]} onPress={() => setQuickOpen(true)}>
                <Text style={styles.quickTitle}>Quick add</Text>
                <Text style={styles.quickSub}>Just calories</Text>
              </Pressable>
            </View>
            <View style={styles.tabs}>
              {LIBRARY.map((t) => (
                <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabOn]}>
                  <Text style={[styles.tabText, tab === t && styles.tabTextOn]}>{t}</Text>
                </Pressable>
              ))}
            </View>
            {library.length === 0 ? (
              <Text style={styles.empty}>
                {tab === 'Recent' ? 'Foods you log show up here.' : tab === 'Favourites' ? 'Tap the star on a food to keep it here.' : 'Foods you quick-add and save show up here.'}
              </Text>
            ) : (
              library.map((f) => <FoodRow key={f.id + f.name} item={f} onPress={() => open(f)} />)
            )}
          </>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {FILTERS.map((f) => (
                <Pressable key={f.id} onPress={() => setFilter(f.id)} style={[styles.filter, filter === f.id && styles.filterOn]}>
                  <Text style={[styles.filterText, filter === f.id && styles.filterTextOn]}>{f.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            {loading && <ActivityIndicator color={colors.muted} style={{ marginTop: 12 }} />}
            {!!error && <Text style={styles.empty}>{error}</Text>}
            {!loading && !error && results.length === 0 && <Text style={styles.empty}>No matches. Try a simpler name, or use Quick add.</Text>}
            {results.length > 0 && (
              <Text style={styles.overline}>
                Best match · {results.length} results
              </Text>
            )}
            {results.map((f) => (
              <FoodRow key={f.id} item={f} onPress={() => open(f)} />
            ))}
          </>
        )}
      </ScrollView>

      <QuickAddSheet
        visible={quickOpen}
        onClose={() => setQuickOpen(false)}
        onAdd={(name, kcal, p, c, f, save) => {
          const item: FoodItem = { id: `custom:${name.toLowerCase()}`, source: 'custom', name, brand: null, kind: 'generic', per100g: null, serving: { label: '1 serving', grams: null, macros: { kcal, protein: p, carbs: c, fat: f } } };
          addEntry({ meal, name, brand: null, amount: '1 serving', grams: null, kcal, protein: p, carbs: c, fat: f, source: 'quick', sourceId: null });
          if (save) addCustomFood(item);
          setQuickOpen(false);
          navigation.goBack();
        }}
      />
    </SafeAreaView>
  );
}

function FoodRow({ item, onPress }: { item: FoodItem; onPress: () => void }) {
  const { unit, qty } = defaultPortion(item);
  const p = portionMacros(item, unit, qty);
  const fav = useFoodStore((s) => s.saved.some((r) => r.kind === 'favourite' && r.key === item.id));
  return (
    <Pressable style={[card, styles.row]} onPress={onPress}>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {[item.brand, p.amount, `${p.macros.kcal} kcal`].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {fav && <StarIcon size={14} color={colors.amber} />}
      <Text style={styles.macros}>
        <Text style={{ color: colors.protein }}>{Math.round(p.macros.protein)}g</Text> <Text style={{ color: colors.carbs }}>{Math.round(p.macros.carbs)}g</Text>{' '}
        <Text style={{ color: colors.fat }}>{Math.round(p.macros.fat)}g</Text>
      </Text>
    </Pressable>
  );
}

function QuickAddSheet({ visible, onClose, onAdd }: { visible: boolean; onClose: () => void; onAdd: (name: string, kcal: number, p: number, c: number, f: number, save: boolean) => void }) {
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [c, setC] = useState('');
  const [f, setF] = useState('');
  const [save, setSave] = useState(false);
  const n = (s: string) => Math.max(0, parseFloat(s.replace(',', '.')) || 0);
  useEffect(() => {
    if (!visible) return;
    setName('');
    setKcal('');
    setP('');
    setC('');
    setF('');
    setSave(false);
  }, [visible]);
  return (
    <Sheet visible={visible} onClose={onClose} title="Quick add" zIndex={60}>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Name (optional)" placeholderTextColor={colors.subtle} />
      <TextInput style={styles.input} value={kcal} onChangeText={setKcal} placeholder="Calories (kcal)" placeholderTextColor={colors.subtle} keyboardType="decimal-pad" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput style={[styles.input, { flex: 1 }]} value={p} onChangeText={setP} placeholder="Protein g" placeholderTextColor={colors.subtle} keyboardType="decimal-pad" />
        <TextInput style={[styles.input, { flex: 1 }]} value={c} onChangeText={setC} placeholder="Carbs g" placeholderTextColor={colors.subtle} keyboardType="decimal-pad" />
        <TextInput style={[styles.input, { flex: 1 }]} value={f} onChangeText={setF} placeholder="Fat g" placeholderTextColor={colors.subtle} keyboardType="decimal-pad" />
      </View>
      <Pressable style={styles.saveRow} onPress={() => setSave((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: save }}>
        <View style={[styles.check, save && styles.checkOn]}>{save && <TrPlusIcon size={10} color={colors.onLight} />}</View>
        <Text style={styles.rowSub}>Save to My foods</Text>
      </Pressable>
      <PrimaryButton label="Add" disabled={n(kcal) <= 0} onPress={() => onAdd(name.trim() || 'Quick add', Math.round(n(kcal)), n(p), n(c), n(f), save && !!name.trim())} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.4, color: colors.text },
  mealChip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: colors.raised },
  mealText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  searchWrap: { paddingHorizontal: 16, paddingTop: 14 },
  search: { height: 46, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  scroll: { padding: 16, gap: 10, paddingBottom: 60 },
  quickRow: { flexDirection: 'row', gap: 10 },
  quick: { flex: 1, padding: 14, gap: 2 },
  quickTitle: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  quickSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle },
  tabs: { flexDirection: 'row', gap: 18, marginTop: 8, paddingHorizontal: 4 },
  tab: { paddingVertical: 6 },
  tabOn: { borderBottomWidth: 2, borderBottomColor: colors.text },
  tabText: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  tabTextOn: { color: colors.text, fontFamily: fonts.semiBold },
  filter: { height: 32, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.raised, justifyContent: 'center' },
  filterOn: { backgroundColor: colors.text },
  filterText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  filterTextOn: { color: colors.onLight, fontFamily: fonts.semiBold },
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.muted, marginTop: 6, paddingHorizontal: 4 },
  empty: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.subtle, paddingHorizontal: 4, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 18 },
  rowTitle: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  rowSub: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.subtle, marginTop: 2 },
  macros: { fontFamily: fonts.medium, fontSize: 11.5 },
  input: { height: 46, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: colors.ghost, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.text, borderColor: colors.text },
});
