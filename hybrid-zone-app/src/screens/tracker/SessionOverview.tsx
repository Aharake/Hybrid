import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SwapExerciseSheet } from '@/components/tracker/SwapExerciseSheet';
import { AddExerciseSheet } from '@/components/tracker/AddExerciseSheet';
import { Sheet } from '@/components/tracker/Sheet';
import { TrCheckIcon, TrChevDownIcon, TrChevLeftIcon, TrMoreIcon, TrPlayIcon } from '@/icons';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { fmtClock } from '@/engine/trackerFormat';
import { useTrackerStore, SessionExercise } from '@/store/trackerStore';
import { weightToKg, weightUnitLabel, weightValueAuto, fmtWeightAuto } from '@/engine/units';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

// Rest times offered in the picker, in seconds.
const REST_CHOICES = [30, 60, 90, 120, 180, 300];

export function SessionOverview() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const {
    activeSessionKey,
    sessions,
    workout,
    sets,
    expandedExercises,
    startWorkout,
    cancelWorkout,
    finishWorkout,
    toggleExpandExercise,
    updateSet,
    removeSet,
    toggleSetDone,
    workoutLogs,
    addSetTo,
    deleteExercise,
    openSwapExercise,
    openAddExercise,
    viewExerciseAnalytics,
    unitSystem,
    focusSetKey,
    clearFocusSet,
    renameSession,
    restTimer,
    selectRestPreset,
    adjustRestTimer,
    startRestTimer,
    pauseRestTimer,
    resumeRestTimer,
    finishRestTimer,
  } = useTrackerStore();

  const [finishing, setFinishing] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [restPickerOpen, setRestPickerOpen] = useState(false);

  const minimize = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.reset({ index: 0, routes: [{ name: 'StrengthTab' }] });
  };

  const openRename = () => {
    setNameDraft(activeSessionKey);
    setRenameError(null);
    setRenameOpen(true);
  };
  const saveRename = () => {
    const result = renameSession(activeSessionKey, nameDraft);
    if (!result.ok) {
      setRenameError(result.error ?? 'Could not rename this workout.');
      return;
    }
    setRenameOpen(false);
  };

  // What each exercise's sets were last time, set by set, for the Previous column.
  const previousSets = useMemo(() => {
    const latest: Record<string, { date: number; sets: { weight: number; reps: number }[] }> = {};
    workoutLogs.forEach((log) => {
      const byName: Record<string, { weight: number; reps: number }[]> = {};
      log.sets.forEach((st) => {
        const k = st.exerciseName.toLowerCase();
        byName[k] = [...(byName[k] ?? []), { weight: st.weight, reps: st.reps }];
      });
      Object.entries(byName).forEach(([k, list]) => {
        if (!latest[k] || log.date > latest[k].date) latest[k] = { date: log.date, sets: list };
      });
    });
    return latest;
  }, [workoutLogs]);
  const sess = sessions[activeSessionKey];

  // When a workout starts, open its first exercise so the set table is in view straight away.
  const autoOpened = useRef(false);
  useEffect(() => {
    if (!workout.active) {
      autoOpened.current = false;
      return;
    }
    if (autoOpened.current || !sess || !sess.exercises.length) return;
    autoOpened.current = true;
    if (expandedExercises.length === 0) toggleExpandExercise(sess.exercises[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workout.active]);

  // The session was removed (e.g. the program was edited) while this screen was open.
  if (!sess) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.topRow}>
          <Pressable style={styles.iconBtnRound} onPress={() => navigation.goBack()}>
            <TrChevLeftIcon size={16} color={colors.text} />
          </Pressable>
        </View>
        <Text style={[styles.h1, { padding: 20, fontSize: 22, lineHeight: 28 }]}>This workout is no longer in your program.</Text>
      </SafeAreaView>
    );
  }

  const viewExercise = (ex: SessionExercise) => {
    viewExerciseAnalytics(ex.id);
    navigation.navigate('ExerciseDetail');
  };

  // The "⋯" on an expanded exercise: everything that used to live behind the Edit toggle.
  const openExerciseMenu = (ex: SessionExercise) => {
    Alert.alert(ex.name, undefined, [
      { text: 'View progress', onPress: () => viewExercise(ex) },
      { text: 'Swap exercise', onPress: () => openSwapExercise(activeSessionKey, ex.id) },
      {
        text: 'Remove exercise',
        style: 'destructive',
        onPress: () =>
          Alert.alert(`Remove ${ex.name}?`, "Sets you've logged for it in this session will be removed too.", [
            { text: 'Keep it', style: 'cancel' },
            { text: 'Remove', style: 'destructive', onPress: () => deleteExercise(activeSessionKey, ex.id) },
          ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const confirmRemoveSet = (exId: string, index: number) => {
    Alert.alert(`Remove set ${index + 1}?`, undefined, [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeSet(exId, index) },
    ]);
  };

  const handleCancel = () => {
    Alert.alert('Discard this workout?', "Sets you've logged in this session won't be saved.", [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: cancelWorkout },
    ]);
  };

  const runFinish = async (includeUnchecked: boolean) => {
    setFinishing(true);
    const result = await finishWorkout({ includeUnchecked });
    setFinishing(false);
    if (!result.ok) {
      Alert.alert(
        "Couldn't save this workout",
        (result.error ?? 'Check your connection and try again.') +
          " Your workout is saved on this device and will upload automatically the next time you're online.",
      );
    }
  };

  // Only checked-off sets are saved, so make sure that's what was meant.
  const handleFinish = () => {
    // Planned sets that were never edited or checked off are just placeholders.
    const rows = sess.exercises.flatMap((ex) => sets[ex.id] || []).filter((r) => !(r.planned && !r.touched && !r.done));
    const checked = rows.filter((r) => r.done && r.reps > 0).length;
    const unchecked = rows.filter((r) => !r.done && r.reps > 0).length;
    if (unchecked > 0) {
      Alert.alert(
        unchecked === 1 ? "1 set isn't checked off" : `${unchecked} sets aren't checked off`,
        'Only checked sets are saved to your workout.',
        [
          { text: 'Keep going', style: 'cancel' },
          ...(checked > 0 ? [{ text: 'Skip them', onPress: () => runFinish(false) }] : []),
          { text: 'Save them too', onPress: () => runFinish(true) },
        ],
      );
      return;
    }
    if (checked === 0) {
      Alert.alert('No sets to save', 'Fill in reps and weight, then tap the check on each set you finish.', [
        { text: 'Keep going', style: 'cancel' },
        { text: 'Discard workout', style: 'destructive', onPress: cancelWorkout },
      ]);
      return;
    }
    runFinish(false);
  };

  const restBusy = restTimer.status === 'running';

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.topRow}>
        {workout.active ? (
          <>
            <View style={styles.topSide}>
              {/* Minimise: the workout keeps running (timers, sets) and shows as a bar above the tab bar. */}
              <Pressable style={styles.iconBtnRound} onPress={minimize} accessibilityRole="button" accessibilityLabel="Minimise workout">
                <TrChevDownIcon size={16} color={colors.text} />
              </Pressable>
            </View>
            <Text style={styles.elapsed}>{fmtClock(workout.seconds)}</Text>
            <View style={[styles.topSide, { alignItems: 'flex-end' }]}>
              <Pressable style={styles.finishBtn} onPress={handleFinish} disabled={finishing}>
                {finishing ? <ActivityIndicator size="small" color={colors.bg} /> : <Text style={styles.finishBtnText}>Finish</Text>}
              </Pressable>
            </View>
          </>
        ) : (
          <Pressable style={styles.iconBtnRound} onPress={() => navigation.goBack()}>
            <TrChevLeftIcon size={16} color={colors.text} />
          </Pressable>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View>
          <Pressable onPress={openRename} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Rename workout ${activeSessionKey}`}>
            <Text style={styles.h1}>{activeSessionKey}</Text>
          </Pressable>
          <Text style={styles.meta}>
            {sess.duration} min · {sess.exercises.length} exercises
          </Text>
          {sess.muscleGroups.length > 0 && <Text style={styles.tags}>{sess.muscleGroups.map((m) => m.name).join(' · ')}</Text>}
        </View>

        <View style={{ gap: 10 }}>
          {sess.exercises.map((ex) => {
            const isExpanded = expandedExercises.includes(ex.id);
            const rows = sets[ex.id] || [];
            const doneCount = rows.filter((r) => r.done).length;
            const totalSets = rows.length || ex.sets;
            const lastTime = previousSets[ex.name.toLowerCase()];
            const firstUndone = rows.findIndex((r) => !r.done);
            return (
              <Animated.View key={ex.id} style={styles.card} layout={LinearTransition.duration(220)}>
                <Pressable style={styles.cardHead} onPress={() => toggleExpandExercise(ex.id)}>
                  <Text style={[styles.exName, isExpanded && styles.exNameOpen]} numberOfLines={1}>
                    {ex.name}
                  </Text>
                  <View style={styles.cardHeadRight}>
                    <Text style={styles.exCount}>
                      {doneCount}/{totalSets}
                    </Text>
                    {isExpanded && (
                      <Pressable hitSlop={8} onPress={() => openExerciseMenu(ex)} accessibilityRole="button" accessibilityLabel={`Options for ${ex.name}`}>
                        <TrMoreIcon size={18} color={colors.neutral500} />
                      </Pressable>
                    )}
                  </View>
                </Pressable>
                {isExpanded && (
                  <Animated.View style={styles.cardBody} entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} layout={LinearTransition.duration(220)}>
                    {rows.length ? (
                      <>
                        <View style={styles.setHead}>
                          <Text style={[styles.setHeadText, styles.colSet]}>SET</Text>
                          <Text style={[styles.setHeadText, styles.colPrev]}>PREVIOUS</Text>
                          <Text style={[styles.setHeadText, styles.colInput]}>{weightUnitLabel(unitSystem).toUpperCase()}</Text>
                          <Text style={[styles.setHeadText, styles.colInput]}>REPS</Text>
                          <View style={styles.colCheck} />
                        </View>
                        {rows.map((row, i) => {
                          // Set N shows what set N was last time; past the number of sets done
                          // last time, it shows last time's final set rather than a dash.
                          const prev = lastTime ? (lastTime.sets[i] ?? lastTime.sets[lastTime.sets.length - 1]) : undefined;
                          const prevText = prev ? `${weightValueAuto(prev.weight, unitSystem)} × ${prev.reps}` : ex.previous ? fmtWeightAuto(ex.previous, unitSystem) : '—';
                          // The set you're on: the first one not checked off yet (or one just added).
                          const isCurrent = !row.done && (i === firstUndone || !!row.fresh);
                          const valueColor = row.done || row.touched || isCurrent ? colors.text : colors.neutral500;
                          return (
                            <View key={i} style={styles.setRow}>
                              <Pressable style={styles.colSet} onLongPress={() => confirmRemoveSet(ex.id, i)} delayLongPress={450} hitSlop={6}>
                                <Text style={[styles.setNum, row.done ? styles.dim : isCurrent && styles.setNumCurrent]}>{i + 1}</Text>
                              </Pressable>
                              <Text style={[styles.setPrev, styles.colPrev, row.done && styles.dim]} numberOfLines={1} adjustsFontSizeToFit>
                                {prevText}
                              </Text>
                              <View style={[styles.numBox, styles.colInput, isCurrent && styles.numBoxCurrent]}>
                                <NumField
                                  style={[styles.numInput, { color: valueColor }]}
                                  editable={!row.done}
                                  value={row.weight}
                                  toText={(kg) => weightValueAuto(kg, unitSystem)}
                                  onChange={(n) => updateSet(ex.id, i, 'weight', weightToKg(n, unitSystem))}
                                  autoFocus={focusSetKey === `${ex.id}:${i}`}
                                  onFocused={clearFocusSet}
                                />
                              </View>
                              <View style={[styles.numBox, styles.colInput, isCurrent && styles.numBoxCurrent]}>
                                <NumField
                                  style={[styles.numInput, { color: valueColor }]}
                                  editable={!row.done}
                                  value={row.reps}
                                  toText={(n) => String(n)}
                                  onChange={(n) => updateSet(ex.id, i, 'reps', Math.round(n))}
                                />
                              </View>
                              <Pressable
                                style={[styles.setCheck, styles.colCheck, row.done && styles.setCheckDone]}
                                onPress={() => toggleSetDone(ex.id, i)}
                                hitSlop={6}
                                accessibilityRole="button"
                                accessibilityLabel={row.done ? `Mark set ${i + 1} not done` : `Mark set ${i + 1} done`}
                              >
                                {row.done && <TrCheckIcon size={17} color={colors.bg} />}
                              </Pressable>
                            </View>
                          );
                        })}
                      </>
                    ) : lastTime ? (
                      // Nothing logged yet today: show what was done last time, so it's in
                      // view before the first set is added.
                      <View style={styles.lastTimeBox}>
                        <Text style={styles.lastTimeLabel}>LAST TIME</Text>
                        <Text style={styles.lastTimeText}>
                          {lastTime.sets.map((st) => `${weightValueAuto(st.weight, unitSystem)}${weightUnitLabel(unitSystem)} × ${st.reps}`).join('   ·   ')}
                        </Text>
                      </View>
                    ) : (
                      <Text style={styles.noSets}>No sets logged yet.</Text>
                    )}
                    <Pressable style={styles.addSetBtn} onPress={() => addSetTo(ex.id)}>
                      <Text style={styles.addSetText}>+ Add set</Text>
                    </Pressable>
                  </Animated.View>
                )}
              </Animated.View>
            );
          })}
          <Pressable style={styles.addExBtn} onPress={() => openAddExercise(activeSessionKey)}>
            <Text style={styles.addExBtnText}>+ Add exercise</Text>
          </Pressable>
          {workout.active && (
            <Pressable onPress={handleCancel} disabled={finishing} style={styles.discardBtn} hitSlop={6}>
              <Text style={styles.discardText}>Discard workout</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      {workout.active ? (
        // The rest timer stays pinned here while you scroll the exercises. Tap the time to choose how long.
        <View style={styles.restWrap}>
          <View style={styles.restBar}>
            <Pressable style={styles.restLeft} onPress={() => setRestPickerOpen(true)} accessibilityRole="button" accessibilityLabel="Choose the rest time">
              <Text style={styles.restTime}>{fmtClock(restTimer.remaining)}</Text>
              <Text style={styles.restLabel}>Rest</Text>
            </Pressable>
            {restTimer.status === 'idle' && (
              <Pressable style={styles.restBtn} onPress={startRestTimer}>
                <Text style={styles.restBtnText}>Start</Text>
              </Pressable>
            )}
            {restTimer.status !== 'idle' && (
              <View style={styles.restRight}>
                <Pressable onPress={finishRestTimer} hitSlop={8} style={styles.skipBtn}>
                  <Text style={styles.skipText}>Skip</Text>
                </Pressable>
                <Pressable style={styles.restBtn} onPress={restBusy ? pauseRestTimer : resumeRestTimer}>
                  <Text style={styles.restBtnText}>{restBusy ? 'Pause' : 'Resume'}</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      ) : (
        <View style={styles.footer}>
          <Pressable style={styles.startBtn} onPress={startWorkout}>
            <TrPlayIcon size={16} color={colors.bg} />
            <Text style={styles.startBtnText}>Start workout</Text>
          </Pressable>
        </View>
      )}

      <SwapExerciseSheet />
      <AddExerciseSheet />

      <Sheet visible={restPickerOpen} onClose={() => setRestPickerOpen(false)} title="Rest time" zIndex={60}>
        <View style={styles.choiceRow}>
          {REST_CHOICES.map((secs) => {
            const selected = restTimer.duration === secs;
            return (
              <Pressable key={secs} style={[styles.choice, selected && styles.choiceOn]} onPress={() => selectRestPreset(secs)} disabled={restBusy}>
                <Text style={[styles.choiceText, selected && styles.choiceTextOn]}>{fmtClock(secs)}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.stepper}>
          <Pressable style={styles.stepBtn} onPress={() => adjustRestTimer(-15)} disabled={restBusy} hitSlop={6} accessibilityLabel="15 seconds shorter">
            <Text style={styles.stepGlyph}>–</Text>
          </Pressable>
          <Text style={styles.stepValue}>{fmtClock(restTimer.duration)}</Text>
          <Pressable style={styles.stepBtn} onPress={() => adjustRestTimer(15)} disabled={restBusy} hitSlop={6} accessibilityLabel="15 seconds longer">
            <Text style={styles.stepGlyph}>+</Text>
          </Pressable>
        </View>
        {restBusy && <Text style={styles.pickerNote}>Pause or skip the running rest to change its length.</Text>}
        <Pressable style={styles.renameSave} onPress={() => setRestPickerOpen(false)}>
          <Text style={styles.renameSaveText}>Done</Text>
        </Pressable>
      </Sheet>

      <Sheet visible={renameOpen} onClose={() => setRenameOpen(false)} title="Rename workout" zIndex={60}>
        <TextInput
          style={styles.renameInput}
          value={nameDraft}
          onChangeText={(v) => {
            setNameDraft(v);
            if (renameError) setRenameError(null);
          }}
          placeholder="Workout name"
          placeholderTextColor={colors.neutral500}
          maxLength={40}
          autoFocus
          selectTextOnFocus
          returnKeyType="done"
          onSubmitEditing={saveRename}
        />
        {!!renameError && <Text style={styles.renameError}>{renameError}</Text>}
        <Pressable style={styles.renameSave} onPress={saveRename}>
          <Text style={styles.renameSaveText}>Save</Text>
        </Pressable>
      </Sheet>
    </SafeAreaView>
  );
}

// A number box that keeps the text being typed as-is while focused (so "82.",
// or clearing the box to retype, isn't snapped back to "0"), and only
// reformats from the stored value once the user leaves it.
function NumField({
  value,
  toText,
  onChange,
  style,
  editable = true,
  autoFocus = false,
  onFocused,
}: {
  value: number;
  toText: (n: number) => string;
  onChange: (n: number) => void;
  style: object;
  editable?: boolean;
  autoFocus?: boolean;
  onFocused?: () => void;
}) {
  const [text, setText] = useState(toText(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(toText(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <TextInput
      style={style}
      keyboardType="decimal-pad"
      editable={editable}
      value={text}
      selectTextOnFocus
      autoFocus={autoFocus}
      onFocus={() => {
        focused.current = true;
        onFocused?.();
      }}
      onBlur={() => {
        focused.current = false;
        setText(toText(value));
      }}
      onChangeText={(v) => {
        setText(v);
        const n = parseFloat(v.replace(',', '.'));
        onChange(Number.isFinite(n) && n >= 0 ? n : 0);
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18 },
  topSide: { flex: 1, alignItems: 'flex-start' },
  elapsed: { fontFamily: fonts.medium, fontSize: 15, color: colors.neutral500, fontVariant: ['tabular-nums'] },
  finishBtn: { backgroundColor: colors.text, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 22, minWidth: 82, alignItems: 'center' },
  finishBtnText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.bg },
  iconBtnRound: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.neutral200, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 24, gap: 22 },
  h1: { fontFamily: fonts.bold, fontSize: 38, letterSpacing: -0.6, color: colors.text, lineHeight: 42 },
  meta: { fontSize: 14, color: colors.neutral500, marginTop: 6, fontFamily: fonts.regular },
  tags: { fontSize: 14, color: colors.strength, marginTop: 4, fontFamily: fonts.medium },
  renameInput: { width: '100%', backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 16, fontSize: 16, color: colors.text, fontFamily: fonts.medium },
  renameError: { fontSize: 12.5, color: colors.red, fontFamily: fonts.regular },
  renameSave: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.text, borderRadius: 999, paddingVertical: 15 },
  renameSaveText: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.bg },
  card: { backgroundColor: colors.neutral100, borderRadius: 26, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 20, paddingHorizontal: 22, gap: 12 },
  cardHeadRight: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  exName: { flex: 1, fontFamily: fonts.medium, fontSize: 17, color: colors.text },
  exNameOpen: { fontFamily: fonts.semiBold },
  exCount: { fontSize: 14, color: colors.neutral500, fontFamily: fonts.regular },
  cardBody: { paddingHorizontal: 14, paddingBottom: 14, gap: 10 },
  lastTimeBox: { gap: 4, paddingVertical: 4, paddingHorizontal: 8 },
  lastTimeLabel: { fontSize: 10.5, letterSpacing: 0.6, color: colors.neutral500, fontFamily: fonts.semiBold },
  lastTimeText: { fontSize: 13.5, lineHeight: 20, color: colors.text, fontFamily: fonts.medium },
  // Column sizes shared by the header and every row so they line up exactly.
  colSet: { width: 34, alignItems: 'center' },
  colPrev: { flex: 1.2, textAlign: 'center' },
  colInput: { flex: 1 },
  colCheck: { width: 44 },
  setHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  setHeadText: { fontSize: 11, letterSpacing: 0.8, color: colors.neutral500, fontFamily: fonts.medium, textAlign: 'center' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  setNum: { fontFamily: fonts.medium, fontSize: 15, color: colors.neutral600 },
  setNumCurrent: { color: colors.text },
  dim: { color: colors.neutral400 },
  setPrev: { fontSize: 15, color: colors.neutral500, fontFamily: fonts.regular },
  numBox: { height: 48, borderRadius: 14, backgroundColor: colors.neutral200, justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  numBoxCurrent: { borderColor: colors.text },
  numInput: { textAlign: 'center', fontFamily: fonts.semiBold, fontSize: 18, padding: 0, width: '100%' },
  setCheck: { height: 44, width: 44, borderRadius: 22, borderWidth: 1.5, borderColor: colors.neutral400, alignItems: 'center', justifyContent: 'center' },
  setCheckDone: { backgroundColor: 'rgba(226,135,47,0.78)', borderColor: 'transparent' },
  noSets: { fontSize: 12.5, color: colors.neutral500, paddingVertical: 4, paddingHorizontal: 8, fontFamily: fonts.regular },
  addSetBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  addSetText: { fontSize: 14.5, color: colors.neutral500, fontFamily: fonts.medium },
  addExBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 26, borderWidth: 1.5, borderColor: colors.neutral400, borderStyle: 'dashed' },
  addExBtnText: { fontSize: 13.5, color: colors.neutral500, fontFamily: fonts.semiBold },
  discardBtn: { alignItems: 'center', paddingVertical: 10 },
  discardText: { fontSize: 13, color: colors.red, fontFamily: fonts.medium },
  restWrap: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10, backgroundColor: colors.bg },
  restBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.neutral200, borderRadius: 999, paddingVertical: 10, paddingLeft: 26, paddingRight: 10 },
  restLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingVertical: 6 },
  restTime: { fontFamily: fonts.semiBold, fontSize: 26, color: colors.text, fontVariant: ['tabular-nums'] },
  restLabel: { fontFamily: fonts.regular, fontSize: 14, color: colors.neutral500 },
  restRight: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  restBtn: { backgroundColor: colors.amber, borderRadius: 999, paddingVertical: 14, paddingHorizontal: 26, minWidth: 92, alignItems: 'center' },
  restBtnText: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.bg },
  skipBtn: { paddingVertical: 8 },
  skipText: { fontFamily: fonts.medium, fontSize: 14, color: colors.neutral500 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { paddingVertical: 11, paddingHorizontal: 18, borderRadius: 999, backgroundColor: colors.neutral200 },
  choiceOn: { backgroundColor: colors.text },
  choiceText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  choiceTextOn: { color: colors.bg },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.neutral200, borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: 10 },
  stepBtn: { width: 48, height: 40, alignItems: 'center', justifyContent: 'center' },
  stepGlyph: { fontFamily: fonts.medium, fontSize: 24, color: colors.text },
  stepValue: { fontFamily: fonts.semiBold, fontSize: 18, color: colors.text, fontVariant: ['tabular-nums'] },
  pickerNote: { fontSize: 12.5, color: colors.neutral500, fontFamily: fonts.regular },
  footer: { paddingHorizontal: 20, paddingBottom: 14 },
  startBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.text, borderRadius: 999, paddingVertical: 15 },
  startBtnText: { fontFamily: fonts.medium, fontSize: 14.5, color: colors.bg },
});
