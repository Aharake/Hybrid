import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fonts } from '@/theme/trackerTokens';
import { NavWorkoutIcon, TrCheckIcon, TrChevDownIcon, TrPlusIcon } from '@/icons';
import { Sheet } from './Sheet';
import { PrimaryButton } from './v2';
import { useTrackerStore, MuscleGroupKey } from '@/store/trackerStore';
import { EXERCISE_LIBRARY, type ExerciseTier } from '@/engine/exerciseLibrary';
import { fmtWeightAuto } from '@/engine/units';

type Group = MuscleGroupKey | 'Custom';
interface Item {
  name: string;
  group: Group;
  tier?: ExerciseTier; // what it needs: nothing, dumbbells or a gym (typed-in exercises have none)
}

type Equip = 'all' | ExerciseTier;
const EQUIP_LABEL: Record<Equip, string> = { all: 'All equipment', gym: 'Gym', db: 'Dumbbells', bw: 'Bodyweight' };
const EQUIP_ORDER: Equip[] = ['all', 'gym', 'db', 'bw'];
type Sort = 'az' | 'recent';
const SORT_LABEL: Record<Sort, string> = { az: 'Sort: A–Z', recent: 'Sort: Recent' };

// "Barbell", "Cable", "Machine", "Dumbbell" or "Bodyweight", read from the exercise's name and what it needs.
function equipmentOf(e: Item): string | null {
  const n = e.name.toLowerCase();
  if (/barbell|bench press|deadlift|squat|rack pull|skull|ez/.test(n) && e.tier === 'gym') return 'Barbell';
  if (/cable|pulldown|pushdown|crossover|face pull/.test(n)) return 'Cable';
  if (/machine|pec deck|leg press|leg curl|leg extension|hack/.test(n)) return 'Machine';
  if (e.tier === 'db') return 'Dumbbell';
  if (e.tier === 'bw') return 'Bodyweight';
  return e.tier === 'gym' ? 'Gym' : null;
}

const FILTERS: { id: Group | 'All'; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'Chest', label: 'Chest' },
  { id: 'Back', label: 'Back' },
  { id: 'Legs', label: 'Legs' },
  { id: 'Shoulders', label: 'Shoulders' },
  { id: 'Arms', label: 'Arms' },
  { id: 'Custom', label: 'Mine' },
];
const RECENT_SHOWN = 4;

// The exercise library: search or filter by muscle, tick as many as you like, add them all.
export function AddExerciseSheet() {
  const { addExerciseFor, addExerciseSearch, closeAddExercise, setAddExerciseSearch, sessions, addExerciseToSession, customExercises, workoutLogs, unitSystem } = useTrackerStore();
  const [filter, setFilter] = useState<Group | 'All'>('All');
  const [equip, setEquip] = useState<Equip>('all');
  const [sort, setSort] = useState<Sort>('az');
  const [picked, setPicked] = useState<Item[]>([]);

  useEffect(() => {
    if (!addExerciseFor) {
      setPicked([]);
      setFilter('All');
      setEquip('all');
      setSort('az');
    }
  }, [addExerciseFor]);

  const library = useMemo(() => {
    const all: Item[] = (Object.keys(EXERCISE_LIBRARY) as MuscleGroupKey[]).flatMap((group) => EXERCISE_LIBRARY[group].map((e) => ({ name: e.name, group, tier: e.tier })));
    const known = new Set(all.map((e) => e.name.toLowerCase()));
    // Exercises this person typed in before — offered again so they're never retyped.
    customExercises.forEach((e) => {
      if (!known.has(e.name.toLowerCase())) all.push({ name: e.name, group: 'Custom' });
    });
    return all.sort((a, b) => a.name.localeCompare(b.name));
  }, [customExercises]);

  // The weight used the last time each exercise was done, most recent first.
  const lastWeights = useMemo(() => {
    const out = new Map<string, number>();
    [...workoutLogs]
      .sort((a, b) => b.date - a.date)
      .forEach((log) =>
        log.sets.forEach((st) => {
          const k = st.exerciseName.toLowerCase();
          if (!out.has(k)) out.set(k, st.weight);
        }),
      );
    return out;
  }, [workoutLogs]);

  if (!addExerciseFor || !sessions[addExerciseFor]) return null;

  const already = new Set(sessions[addExerciseFor].exercises.map((e) => e.name.toLowerCase()));
  const rawQuery = (addExerciseSearch || '').trim();
  const query = rawQuery.toLowerCase();
  const lastOrder = [...lastWeights.keys()]; // most recently done first
  const rank = (e: Item) => {
    const i = lastOrder.indexOf(e.name.toLowerCase());
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  const matches = library
    .filter((e) => !already.has(e.name.toLowerCase()) && (filter === 'All' || e.group === filter) && (equip === 'all' || e.tier === equip) && (!query || e.name.toLowerCase().includes(query)))
    .sort((a, b) => (sort === 'recent' ? rank(a) - rank(b) || a.name.localeCompare(b.name) : 0));
  const byName = new Map(matches.map((e) => [e.name.toLowerCase(), e]));
  const recent = [...lastWeights.keys()]
    .map((k) => byName.get(k))
    .filter((e): e is Item => !!e)
    .slice(0, RECENT_SHOWN);

  const isPicked = (e: Item) => picked.some((p) => p.name === e.name);
  const toggle = (e: Item) => setPicked((cur) => (cur.some((p) => p.name === e.name) ? cur.filter((p) => p.name !== e.name) : [...cur, e]));

  const create = () => {
    if (!rawQuery) {
      Alert.alert('Name your exercise', 'Type its name in the search box, then tap Create.');
      return;
    }
    if (already.has(query)) {
      Alert.alert('Already in this workout', `${rawQuery} is already on the list.`);
      return;
    }
    const existing = library.find((e) => e.name.toLowerCase() === query);
    const item: Item = existing ?? { name: rawQuery, group: 'Custom' };
    if (!isPicked(item)) toggle(item);
    setAddExerciseSearch('');
  };

  const addAll = () => {
    picked.forEach((p) => addExerciseToSession(p.name, p.group));
    closeAddExercise();
  };

  const row = (e: Item) => {
    const on = isPicked(e);
    const last = lastWeights.get(e.name.toLowerCase());
    return (
      <Pressable key={e.name} style={[styles.row, on && styles.rowOn]} onPress={() => toggle(e)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
        <View style={styles.thumb}>
          <NavWorkoutIcon size={20} color={colors.muted} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.name} numberOfLines={1}>
            {e.name}
          </Text>
          <Text style={styles.sub}>{[e.group === 'Custom' ? 'Your exercise' : e.group, ...(equipmentOf(e) ? [equipmentOf(e) as string] : []), ...(last ? [`last ${fmtWeightAuto(last, unitSystem)}`] : [])].join(' · ')}</Text>
        </View>
        <View style={[styles.tick, on && styles.tickOn]}>{on ? <TrCheckIcon size={15} color={colors.bg} /> : <TrPlusIcon size={14} color={colors.text} />}</View>
      </Pressable>
    );
  };

  // Picked exercises that were typed in and aren't in the library yet.
  const typed = picked.filter((p) => !library.some((e) => e.name === p.name));

  return (
    <Sheet
      visible
      onClose={closeAddExercise}
      title="Add exercise"
      tall
      footer={picked.length ? <PrimaryButton height={54} label={`Add ${picked.length} ${picked.length === 1 ? 'exercise' : 'exercises'}`} onPress={addAll} /> : undefined}
    >
      <View style={styles.searchRow}>
        <TextInput style={styles.search} placeholder={`Search ${library.length} exercises`} placeholderTextColor={colors.neutral500} value={addExerciseSearch} onChangeText={setAddExerciseSearch} />
        <Pressable style={styles.createBtn} onPress={create} accessibilityRole="button">
          <Text style={styles.createText}>Create</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
        {FILTERS.map((f) => (
          <Pressable key={f.id} style={[styles.chip, filter === f.id && styles.chipOn]} onPress={() => setFilter(f.id)}>
            <Text style={[styles.chipText, filter === f.id && styles.chipTextOn]}>{f.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.selects}>
        <Pressable style={styles.select} onPress={() => setEquip(EQUIP_ORDER[(EQUIP_ORDER.indexOf(equip) + 1) % EQUIP_ORDER.length])} accessibilityRole="button" accessibilityLabel="Change equipment filter">
          <Text style={styles.selectText}>{EQUIP_LABEL[equip]}</Text>
          <TrChevDownIcon size={13} color={colors.muted} />
        </Pressable>
        <Pressable style={styles.select} onPress={() => setSort(sort === 'az' ? 'recent' : 'az')} accessibilityRole="button" accessibilityLabel="Change sort order">
          <Text style={styles.selectText}>{SORT_LABEL[sort]}</Text>
          <TrChevDownIcon size={13} color={colors.muted} />
        </Pressable>
      </View>
      {typed.length > 0 && <View style={{ gap: 2 }}>{typed.map(row)}</View>}
      {recent.length > 0 && !query && (
        <View style={{ gap: 2 }}>
          <Text style={styles.overline}>RECENT</Text>
          {recent.map(row)}
        </View>
      )}
      {matches.length > 0 ? (
        <View style={{ gap: 2 }}>
          <Text style={styles.overline}>{query ? 'RESULTS' : 'ALL EXERCISES'}</Text>
          {matches.filter((e) => query || !recent.includes(e)).map(row)}
        </View>
      ) : (
        <Text style={styles.empty}>{rawQuery ? `No match for "${rawQuery}". Tap Create to add it.` : 'Nothing here yet.'}</Text>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', gap: 8 },
  search: { flex: 1, height: 46, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, fontSize: 15, color: colors.text, fontFamily: fonts.regular },
  createBtn: { height: 46, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.raised, justifyContent: 'center' },
  createText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  chips: { gap: 6 },
  selects: { flexDirection: 'row', gap: 8 },
  select: { flex: 1, height: 36, borderRadius: 12, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  selectText: { fontFamily: fonts.regular, fontSize: 13, color: colors.text },
  chip: { height: 32, paddingHorizontal: 13, borderRadius: 16, backgroundColor: colors.raised, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.text },
  chipText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  chipTextOn: { color: colors.onLight },
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, color: colors.muted, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: 'transparent' },
  rowOn: { backgroundColor: 'rgba(34,197,94,0.08)', borderColor: 'rgba(34,197,94,0.35)' },
  thumb: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  tick: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#3a3a3e', alignItems: 'center', justifyContent: 'center' },
  tickOn: { backgroundColor: colors.green, borderColor: colors.green },
  empty: { fontSize: 13, color: colors.neutral500, textAlign: 'center', paddingVertical: 16, fontFamily: fonts.regular },
});
