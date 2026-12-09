import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Glow } from '@/components/tracker/Glow';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Sheet } from '@/components/tracker/Sheet';
import { PhotoLogSheet } from '@/components/tracker/PhotoLogSheet';
import { PrimaryButton, card } from '@/components/tracker/v2';
import { TrChevDownIcon, TrPlusIcon, StarIcon, XIcon, TrCheckIcon, BoltIcon, SearchGlassIcon, TrBarcodeIcon } from '@/icons';
import { MacroChip } from '@/components/tracker/MacroBits';
import { colors, fonts } from '@/theme/trackerTokens';
import { useFoodStore } from '@/store/foodStore';
import { searchFoods, type FoodItem, type FoodKind, type Meal, type SavedKind } from '@/api/food';
import { MEAL_LABEL, defaultPortion, portionMacros } from '@/engine/nutrition';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

type Filter = 'all' | FoodKind;
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'generic', label: 'Generic' },
  { id: 'brand', label: 'Brands' },
  { id: 'restaurant', label: 'Restaurants' },
];
const LIBRARY = ['Recent', 'Favourites', 'My meals', 'Recipes'] as const;
const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];

// Add food: search every database at once, or pick from Recent / Favourites / My foods,
// scan a barcode, log from a photo, or quick-add just the calories.
export function AddFoodScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { meal, setMeal, setSelected, recentFoods, saved, addEntry, addCustomFood, saveComposite, removeSaved, ensure } = useFoodStore();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [tab, setTab] = useState<(typeof LIBRARY)[number]>('Recent');
  const [results, setResults] = useState<FoodItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [composeKind, setComposeKind] = useState<'meal' | 'recipe' | null>(null);
  const [focused, setFocused] = useState(false);
  const [added, setAdded] = useState<Set<string>>(new Set());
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

  const kindsFor = (t: (typeof LIBRARY)[number]): SavedKind[] => (t === 'Favourites' ? ['favourite', 'custom'] : t === 'My meals' ? ['meal'] : ['recipe']);
  const libraryRows: { item: FoodItem; savedId?: string }[] =
    tab === 'Recent' ? recentFoods().map((item) => ({ item })) : saved.filter((r) => kindsFor(tab).includes(r.kind)).map((r) => ({ item: r.food, savedId: r.id }));
  const composeTab = tab === 'My meals' ? 'meal' : tab === 'Recipes' ? 'recipe' : null;

  // The + on a row logs the usual portion straight to the chosen meal.
  const quickLog = (item: FoodItem) => {
    const { unit, qty } = defaultPortion(item);
    const p = portionMacros(item, unit, qty);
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
    setAdded((a) => new Set(a).add(item.id));
  };

  const cycleMeal = () => setMeal(MEALS[(MEALS.indexOf(meal) + 1) % MEALS.length]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.top}>
        <Pressable style={styles.back} onPress={() => navigation.goBack()} accessibilityLabel="Close">
          <XIcon size={14} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.topTitle}>Add food</Text>
        </View>
        <Pressable style={styles.mealChip} onPress={cycleMeal} accessibilityLabel={`Adding to ${MEAL_LABEL[meal]}, tap to change`}>
          <Text style={styles.mealText}>{MEAL_LABEL[meal]}</Text>
          <TrChevDownIcon size={12} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.searchWrap}>
        <View style={[styles.searchBox, focused && { borderColor: colors.text }]}>
          <SearchGlassIcon size={18} color={colors.muted} />
          <TextInput
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={styles.search}
            value={q}
            onChangeText={setQ}
            placeholder="Search foods & brands"
            placeholderTextColor={colors.subtle}
            autoCorrect={false}
            returnKeyType="search"
          />
          {q.length > 0 && (
            <Pressable style={styles.clear} onPress={() => setQ('')} accessibilityLabel="Clear search" hitSlop={8}>
              <XIcon size={11} color={colors.muted} />
            </Pressable>
          )}
        </View>
        <Pressable style={styles.scanBtn} onPress={() => navigation.navigate('BarcodeScan')} accessibilityRole="button" accessibilityLabel="Scan barcode">
          <TrBarcodeIcon size={20} color={colors.onLight} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {results === null ? (
          <>
            <Pressable style={styles.photoCard} onPress={() => setPhotoOpen(true)} accessibilityRole="button">
              <View style={styles.photoIco}>
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.onLight} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
                  <Path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                  <Circle cx={12} cy={13} r={3.5} />
                </Svg>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.quickTitle}>Take a photo of your meal</Text>
                <Text style={styles.quickSub}>AI estimates the calories and macros</Text>
              </View>
            </Pressable>
            <View style={styles.quickRow}>
              <Pressable style={[card, styles.quick]} onPress={() => navigation.navigate('BarcodeScan')}>
                <View style={styles.quickIco}>
                  <TrBarcodeIcon size={16} color={colors.text} />
                </View>
                <View>
                  <Text style={styles.quickTitle}>Scan barcode</Text>
                  <Text style={styles.quickSub}>Packaged food</Text>
                </View>
              </Pressable>
              <Pressable style={[card, styles.quick]} onPress={() => setQuickOpen(true)}>
                <View style={styles.quickIco}>
                  <BoltIcon size={16} color={colors.text} />
                </View>
                <View>
                  <Text style={styles.quickTitle}>Quick add</Text>
                  <Text style={styles.quickSub}>Just calories</Text>
                </View>
              </Pressable>
            </View>
            <View style={styles.tabs}>
              {LIBRARY.map((t) => (
                <Pressable key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}>
                  <Text style={[styles.tabText, tab === t && styles.tabTextOn]}>{t}</Text>
                </Pressable>
              ))}
            </View>
            {composeTab && (
              <Pressable style={styles.createCard} onPress={() => setComposeKind(composeTab)} accessibilityRole="button">
                <View style={styles.quickIco}>
                  <TrPlusIcon size={16} color={colors.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.quickTitle}>{composeTab === 'meal' ? 'Create a meal' : 'Create a recipe'}</Text>
                  <Text style={styles.quickSub}>{composeTab === 'meal' ? 'Save foods you eat together' : 'Ingredients split into servings'}</Text>
                </View>
              </Pressable>
            )}
            {libraryRows.length === 0 ? (
              <Text style={styles.empty}>
                {tab === 'Recent'
                  ? 'Foods you log show up here.'
                  : tab === 'Favourites'
                    ? 'Tap the star on a food to keep it here.'
                    : tab === 'My meals'
                      ? 'Meals you save show up here. Press and hold one to remove it.'
                      : 'Recipes you save show up here. Press and hold one to remove it.'}
              </Text>
            ) : (
              <View style={[card, styles.group]}>
                {libraryRows.map((r, i) => (
                  <FoodRow
                    key={(r.savedId ?? r.item.id) + r.item.name}
                    item={r.item}
                    first={i === 0}
                    added={added.has(r.item.id)}
                    onPress={() => open(r.item)}
                    onAdd={() => quickLog(r.item)}
                    onLongPress={
                      r.savedId && composeTab
                        ? () =>
                            Alert.alert(`Remove ${r.item.name}?`, undefined, [
                              { text: 'Keep', style: 'cancel' },
                              { text: 'Remove', style: 'destructive', onPress: () => removeSaved(r.savedId as string) },
                            ])
                        : undefined
                    }
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {FILTERS.map((f) => (
                <Pressable key={f.id} onPress={() => setFilter(f.id)} style={[styles.tab, filter === f.id && styles.tabOn]}>
                  <Text style={[styles.tabText, filter === f.id && styles.tabTextOn]}>{f.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            {loading && <ActivityIndicator color={colors.muted} style={{ marginTop: 12 }} />}
            {!!error && <Text style={styles.empty}>{error}</Text>}
            {!loading && !error && results.length === 0 && <Text style={styles.empty}>No matches. Try a simpler name, or use Quick add.</Text>}
            {results.length > 0 && (
              <View style={styles.resultsHead}>
                <Text style={styles.overline}>Best match</Text>
                <Text style={styles.count}>
                  {results.length} result{results.length === 1 ? '' : 's'}
                </Text>
              </View>
            )}
            {results.length > 0 && <BestMatch item={results[0]} added={added.has(results[0].id)} onPress={() => open(results[0])} onAdd={() => quickLog(results[0])} />}
            {results.length > 1 && (
              <View style={[card, styles.group]}>
                {results.slice(1).map((f, i) => (
                  <FoodRow key={f.id} item={f} first={i === 0} added={added.has(f.id)} onPress={() => open(f)} onAdd={() => quickLog(f)} />
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>

      <ComposeSheet
        kind={composeKind}
        onClose={() => setComposeKind(null)}
        onSave={(kind, item) => {
          saveComposite(kind, item);
          setComposeKind(null);
        }}
      />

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
      <PhotoLogSheet
        visible={photoOpen}
        onClose={() => setPhotoOpen(false)}
        onAdded={() => {
          setPhotoOpen(false);
          navigation.goBack();
        }}
      />
    </SafeAreaView>
  );
}

function FoodRow({ item, onPress, onAdd, onLongPress, first, added }: { item: FoodItem; onPress: () => void; onAdd: () => void; onLongPress?: () => void; first?: boolean; added?: boolean }) {
  const { unit, qty } = defaultPortion(item);
  const p = portionMacros(item, unit, qty);
  const fav = useFoodStore((s) => s.saved.some((r) => r.kind === 'favourite' && r.key === item.id));
  const verified = item.source === 'usda' || item.source === 'nutritionix' || item.source === 'fatsecret';
  const parts = item.parts?.length ? `${item.parts.length} item${item.parts.length === 1 ? '' : 's'} · ` : '';
  return (
    <View style={[styles.row, !first && styles.rowDivider]}>
      <Pressable style={{ flex: 1, gap: 4 }} onPress={onPress} onLongPress={onLongPress}>
        <View style={styles.rowNameLine}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {item.name}
          </Text>
          {verified && (
            <View style={styles.verified}>
              <TrCheckIcon size={9} color={colors.text} />
            </View>
          )}
          {fav && <StarIcon size={13} color={colors.amber} />}
        </View>
        <Text style={styles.rowSub} numberOfLines={1}>
          {item.brand ? <Text style={{ color: colors.subtle }}>{item.brand} · </Text> : null}
          {parts}
          {p.amount} · <Text style={styles.rowKcal}>{p.macros.kcal} kcal</Text>
        </Text>
        <View style={styles.macroLine}>
          <MacroChip kind="protein" g={p.macros.protein} size={13} fontSize={12} />
          <MacroChip kind="carbs" g={p.macros.carbs} size={13} fontSize={12} />
          <MacroChip kind="fat" g={p.macros.fat} size={13} fontSize={12} />
        </View>
      </Pressable>
      <Pressable style={[styles.addBtn, added && styles.addBtnDone]} onPress={onAdd} accessibilityRole="button" accessibilityLabel={`Add ${item.name}`}>
        {added ? <TrCheckIcon size={16} color={colors.onLight} /> : <TrPlusIcon size={16} color={colors.text} />}
      </Pressable>
    </View>
  );
}

// The top hit gets a bigger card with a soft glow, like in the design.
function BestMatch({ item, onPress, onAdd, added }: { item: FoodItem; onPress: () => void; onAdd: () => void; added?: boolean }) {
  const { unit, qty } = defaultPortion(item);
  const p = portionMacros(item, unit, qty);
  const verified = item.source === 'usda' || item.source === 'nutritionix' || item.source === 'fatsecret';
  return (
    <View style={[card, styles.best]}>
      <Glow glows={[{ color: colors.protein, opacity: 0.18, cx: '100%', cy: '0%', r: '60%' }]} />
      <Pressable style={{ flex: 1, gap: 4 }} onPress={onPress}>
        <View style={styles.rowNameLine}>
          <Text style={styles.bestTitle} numberOfLines={1}>
            {item.name}
          </Text>
          {verified && (
            <View style={styles.verified}>
              <TrCheckIcon size={9} color={colors.text} />
            </View>
          )}
        </View>
        <Text style={styles.rowSub} numberOfLines={1}>
          {item.brand ? <Text style={{ color: colors.subtle }}>{item.brand} · </Text> : null}
          {p.amount} · <Text style={styles.rowKcal}>{p.macros.kcal} kcal</Text>
        </Text>
        <View style={styles.macroLine}>
          <MacroChip kind="protein" g={p.macros.protein} />
          <MacroChip kind="carbs" g={p.macros.carbs} />
          <MacroChip kind="fat" g={p.macros.fat} />
        </View>
      </Pressable>
      <Pressable style={[styles.bestAdd, added && { backgroundColor: colors.strength }]} onPress={onAdd} accessibilityRole="button" accessibilityLabel={`Add ${item.name}`}>
        {added ? <TrCheckIcon size={18} color={colors.onLight} /> : <TrPlusIcon size={18} color={colors.onLight} />}
      </Pressable>
    </View>
  );
}

// Build a meal (foods eaten together) or a recipe (ingredients split into servings) from the
// foods already used in the app — each counts as its usual portion.
function ComposeSheet({ kind, onClose, onSave }: { kind: 'meal' | 'recipe' | null; onClose: () => void; onSave: (kind: 'meal' | 'recipe', item: FoodItem) => void }) {
  const { recentFoods, saved } = useFoodStore();
  const [name, setName] = useState('');
  const [servings, setServings] = useState('1');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (kind) {
      setName('');
      setServings('1');
      setPicked(new Set());
    }
  }, [kind]);
  if (!kind) return null;
  const pool: FoodItem[] = [];
  const seen = new Set<string>();
  [...recentFoods(), ...saved.filter((r) => r.kind === 'favourite' || r.kind === 'custom').map((r) => r.food)].forEach((f) => {
    if (!seen.has(f.id)) {
      seen.add(f.id);
      pool.push(f);
    }
  });
  const chosen = pool.filter((f) => picked.has(f.id));
  const totals = chosen.reduce(
    (t, f) => {
      const { unit, qty } = defaultPortion(f);
      const m = portionMacros(f, unit, qty).macros;
      return { kcal: t.kcal + m.kcal, protein: t.protein + m.protein, carbs: t.carbs + m.carbs, fat: t.fat + m.fat };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const n = kind === 'recipe' ? Math.max(1, Math.round(parseFloat(servings.replace(',', '.')) || 1)) : 1;
  const per = { kcal: Math.round(totals.kcal / n), protein: Math.round((totals.protein / n) * 10) / 10, carbs: Math.round((totals.carbs / n) * 10) / 10, fat: Math.round((totals.fat / n) * 10) / 10 };
  const toggle = (id: string) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const save = () => {
    const title = name.trim();
    if (!title || chosen.length === 0) return;
    const item: FoodItem = {
      id: `${kind}:${title.toLowerCase()}`,
      source: kind,
      name: title,
      brand: null,
      kind: 'generic',
      per100g: null,
      serving: { label: kind === 'meal' ? '1 meal' : '1 serving', grams: null, macros: per },
      parts: chosen.map((f) => {
        const { unit, qty } = defaultPortion(f);
        const pm = portionMacros(f, unit, qty);
        return { name: f.name, amount: pm.amount, kcal: pm.macros.kcal };
      }),
    };
    onSave(kind, item);
  };
  return (
    <Sheet visible={!!kind} onClose={onClose} title={kind === 'meal' ? 'Create a meal' : 'Create a recipe'} tall zIndex={60} footer={<PrimaryButton height={52} label={`Save ${kind}`} disabled={!name.trim() || chosen.length === 0} onPress={save} />}>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder={kind === 'meal' ? 'Meal name, e.g. Post-workout shake' : 'Recipe name'} placeholderTextColor={colors.subtle} />
      {kind === 'recipe' && (
        <View style={styles.servRow}>
          <Text style={styles.rowTitle}>Servings the recipe makes</Text>
          <TextInput style={[styles.input, styles.servInput]} value={servings} onChangeText={setServings} keyboardType="number-pad" maxLength={2} selectTextOnFocus />
        </View>
      )}
      <Text style={styles.overline}>Pick the foods ({chosen.length} chosen)</Text>
      {pool.length === 0 ? (
        <Text style={styles.empty}>Log or favourite a few foods first, then they show up here to build from.</Text>
      ) : (
        <View style={[card, styles.group]}>
          {pool.map((f, i) => {
            const on = picked.has(f.id);
            const { unit, qty } = defaultPortion(f);
            const pm = portionMacros(f, unit, qty);
            return (
              <Pressable key={f.id} style={[styles.row, i > 0 && styles.rowDivider]} onPress={() => toggle(f.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {f.name}
                  </Text>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    {pm.amount} · {pm.macros.kcal} kcal
                  </Text>
                </View>
                <View style={[styles.check, on && styles.checkOn]}>{on && <TrCheckIcon size={12} color={colors.onLight} />}</View>
              </Pressable>
            );
          })}
        </View>
      )}
      {chosen.length > 0 && (
        <Text style={styles.empty}>
          {kind === 'recipe' ? 'Per serving' : 'Total'}: {per.kcal} kcal · {per.protein} g protein · {per.carbs} g carbs · {per.fat} g fat
        </Text>
      )}
    </Sheet>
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
  photoCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  photoIco: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  mealChip: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.raised },
  mealText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  searchWrap: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 14 },
  searchBox: { flex: 1, height: 52, borderRadius: 26, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  search: { flex: 1, height: 52, fontFamily: fonts.regular, fontSize: 16, color: colors.text },
  scanBtn: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 10, paddingBottom: 60 },
  quickRow: { flexDirection: 'row', gap: 8 },
  quick: { flex: 1, padding: 12, gap: 8, borderRadius: 18 },
  quickIco: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  quickTitle: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  quickSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.subtle, marginTop: 1 },
  tabs: { flexDirection: 'row', gap: 6 },
  tab: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  tabOn: { backgroundColor: colors.text, borderColor: colors.text },
  tabText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.muted },
  tabTextOn: { color: colors.onLight },
  filter: { height: 32, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.raised, justifyContent: 'center' },
  filterOn: { backgroundColor: colors.text },
  filterText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  filterTextOn: { color: colors.onLight, fontFamily: fonts.semiBold },
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.muted, marginTop: 6, paddingHorizontal: 4 },
  empty: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.subtle, paddingHorizontal: 4, marginTop: 6 },
  group: { borderRadius: 22, paddingHorizontal: 16, paddingVertical: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  rowNameLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowTitle: { flexShrink: 1, fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  rowSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  rowKcal: { fontFamily: fonts.semiBold, color: colors.text },
  macroLine: { flexDirection: 'row', gap: 12 },
  verified: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.running, alignItems: 'center', justifyContent: 'center' },
  clear: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  createCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.faint },
  resultsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4, marginTop: 2 },
  count: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle },
  best: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 22, overflow: 'hidden' },
  bestTitle: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  bestAdd: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  addBtnDone: { backgroundColor: colors.strength },
  servRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  servInput: { width: 64, textAlign: 'center' },
  addBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  input: { height: 46, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: colors.ghost, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.text, borderColor: colors.text },
});
