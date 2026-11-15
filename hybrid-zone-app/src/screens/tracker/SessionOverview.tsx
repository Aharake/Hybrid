import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WorkoutTimerBlock } from '@/components/tracker/WorkoutTimerBlock';
import { SwapExerciseSheet } from '@/components/tracker/SwapExerciseSheet';
import { AddExerciseSheet } from '@/components/tracker/AddExerciseSheet';
import { Sheet } from '@/components/tracker/Sheet';
import { BarbellIcon, TrChartIcon, TrCheckIcon, TrChevDownIcon, TrChevLeftIcon, TrChevRightIcon, TrClockIcon, TrPlayIcon, TrPlusIcon, TrStrengthIcon, TrSwapIcon, TrTrashIcon } from '@/icons';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { getTodayFull } from '@/engine/calendar';
import { useTrackerStore, SessionExercise } from '@/store/trackerStore';
import { fmtWeightAuto, weightToKg, weightUnitLabel, weightValueAuto } from '@/engine/units';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

export function SessionOverview() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const {
    activeSessionKey,
    sessions,
    workout,
    sets,
    expandedExercises,
    editingExercises,
    startWorkout,
    cancelWorkout,
    finishWorkout,
    toggleEditExercises,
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
  } = useTrackerStore();

  const [finishing, setFinishing] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);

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

  const isToday = sess.day === getTodayFull();
  const titleText = isToday ? "Today's Workout" : sess.day === 'Unscheduled' ? 'Workout' : `${sess.day}'s Workout`;

  const viewExercise = (ex: SessionExercise) => {
    viewExerciseAnalytics(ex.id);
    navigation.navigate('ExerciseDetail');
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
    const rows = sess.exercises.flatMap((ex) => sets[ex.id] || []);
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

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.topRow}>
        {workout.active ? (
          <>
            <View style={styles.topLeft}>
              {/* Minimise: the workout keeps running (timers, sets) and shows as a bar above the tab bar. */}
              <Pressable style={styles.iconBtnRound} onPress={minimize} accessibilityRole="button" accessibilityLabel="Minimise workout">
                <TrChevDownIcon size={16} color={colors.text} />
              </Pressable>
              <Pressable onPress={handleCancel} disabled={finishing}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </View>
            <Pressable style={styles.finishBtn} onPress={handleFinish} disabled={finishing}>
              {finishing ? (
                <ActivityIndicator size="small" color={colors.bg} />
              ) : (
                <Text style={styles.finishBtnText}>Finish</Text>
              )}
            </Pressable>
          </>
        ) : (
          <Pressable style={styles.iconBtnRound} onPress={() => navigation.goBack()}>
            <TrChevLeftIcon size={16} color={colors.text} />
          </Pressable>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text style={styles.kicker}>{titleText}</Text>
        <Pressable onPress={openRename} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Rename workout ${activeSessionKey}`}>
          <Text style={styles.h1}>{activeSessionKey}</Text>
          <Text style={styles.renameHint}>Tap to rename</Text>
        </Pressable>
        <View style={styles.pillsRow}>
          <View style={styles.pill}>
            <TrClockIcon size={12} color={colors.neutral500} />
            <Text style={styles.pillText}>{sess.duration} min</Text>
          </View>
          <View style={styles.pill}>
            <TrStrengthIcon size={12} color={colors.neutral500} />
            <Text style={styles.pillText}>{sess.exercises.length} exercises</Text>
          </View>
          {sess.muscleGroups.map((m) => (
            <View key={m.name} style={[styles.pill, styles.pillAccent]}>
              <Text style={[styles.pillText, styles.pillAccentText]}>{m.name}</Text>
            </View>
          ))}
        </View>

        {workout.active && <WorkoutTimerBlock />}

        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Exercises</Text>
          <Text style={styles.link} onPress={toggleEditExercises}>
            {editingExercises ? 'Done' : 'Edit'}
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          {sess.exercises.map((ex) => {
            const isExpanded = expandedExercises.includes(ex.id);
            const rows = sets[ex.id] || [];
            const lastTime = previousSets[ex.name.toLowerCase()];
            return (
              <Animated.View key={ex.id} style={styles.exWrap} layout={LinearTransition.duration(220)}>
                <Pressable style={styles.exPill} onPress={() => toggleExpandExercise(ex.id)}>
                  <Text style={styles.exName}>{ex.name}</Text>
                  <View style={styles.exRight}>
                    <Text style={styles.exSets}>{ex.sets} sets</Text>
                    {editingExercises && (
                      <Pressable
                        hitSlop={6}
                        style={styles.exDel}
                        onPress={(e) => {
                          e.stopPropagation();
                          deleteExercise(activeSessionKey, ex.id);
                        }}
                      >
                        <TrTrashIcon size={15} color="#ef4444" />
                      </Pressable>
                    )}
                    <Pressable
                      hitSlop={6}
                      style={styles.exIconBtn}
                      onPress={(e) => {
                        e.stopPropagation();
                        viewExercise(ex);
                      }}
                    >
                      <TrChartIcon size={17} color={colors.text} />
                    </Pressable>
                    <Pressable
                      hitSlop={6}
                      style={styles.exIconBtn}
                      onPress={(e) => {
                        e.stopPropagation();
                        openSwapExercise(activeSessionKey, ex.id);
                      }}
                    >
                      <TrSwapIcon size={15} color={colors.text} />
                    </Pressable>
                    <View style={{ transform: [{ rotate: isExpanded ? '90deg' : '0deg' }] }}>
                      <TrChevRightIcon size={14} color={colors.text} />
                    </View>
                  </View>
                </Pressable>
                {isExpanded && (
                  <Animated.View
                    style={styles.exExpand}
                    entering={FadeIn.duration(180)}
                    exiting={FadeOut.duration(140)}
                    layout={LinearTransition.duration(220)}
                  >
                    {rows.length ? (
                      <>
                        <View style={styles.setHead}>
                          <Text style={[styles.setHeadText, styles.colSet]}>SET</Text>
                          <Text style={[styles.setHeadText, styles.colPrev]}>PREVIOUS</Text>
                          <View style={[styles.colInput, styles.setHeadIconText]}>
                            <BarbellIcon size={13} color={colors.neutral500} />
                            <Text style={styles.setHeadText}>{weightUnitLabel(unitSystem).toUpperCase()}</Text>
                          </View>
                          <Text style={[styles.setHeadText, styles.colInput]}>REPS</Text>
                          <View style={[styles.colCheck, { alignItems: 'center' }]}>
                            <TrCheckIcon size={15} color={colors.neutral500} />
                          </View>
                        </View>
                        {rows.map((row, i) => {
                          // Set N shows what set N was last time; past the number of sets done
                          // last time, it shows last time's final set rather than a dash.
                          const prev = lastTime ? (lastTime.sets[i] ?? lastTime.sets[lastTime.sets.length - 1]) : undefined;
                          const prevText = prev
                            ? `${weightValueAuto(prev.weight, unitSystem)}${weightUnitLabel(unitSystem)} x ${prev.reps}`
                            : ex.previous
                              ? fmtWeightAuto(ex.previous, unitSystem)
                              : '—';
                          const valueColor = row.done || row.touched ? colors.text : colors.neutral500;
                          // A just-added set: both boxes are outlined until it's checked off,
                          // and the cursor starts in the weight box with its number selected.
                          const isFresh = !!row.fresh && !row.done;
                          return (
                            <View key={i} style={styles.setRow}>
                              <View style={[styles.setBadge, styles.colSet]}>
                                <Text style={styles.setBadgeText}>{i + 1}</Text>
                              </View>
                              <Text style={[styles.setPrev, styles.colPrev]} numberOfLines={1} adjustsFontSizeToFit>
                                {prevText}
                              </Text>
                              <View style={[styles.numBox, styles.colInput, isFresh && styles.numBoxFresh]}>
                                <NumField
                                  style={[styles.numInput, { color: isFresh ? colors.text : valueColor }]}
                                  editable={!row.done}
                                  value={row.weight}
                                  toText={(kg) => weightValueAuto(kg, unitSystem)}
                                  onChange={(n) => updateSet(ex.id, i, 'weight', weightToKg(n, unitSystem))}
                                  autoFocus={focusSetKey === `${ex.id}:${i}`}
                                  onFocused={clearFocusSet}
                                />
                              </View>
                              <View style={[styles.numBox, styles.colInput, isFresh && styles.numBoxFresh]}>
                                <NumField
                                  style={[styles.numInput, { color: isFresh ? colors.text : valueColor }]}
                                  editable={!row.done}
                                  value={row.reps}
                                  toText={(n) => String(n)}
                                  onChange={(n) => updateSet(ex.id, i, 'reps', Math.round(n))}
                                />
                              </View>
                              {editingExercises ? (
                                <Pressable style={[styles.setCheck, styles.colCheck]} onPress={() => removeSet(ex.id, i)} hitSlop={6}>
                                  <TrTrashIcon size={15} color="#ef4444" />
                                </Pressable>
                              ) : (
                                <Pressable style={[styles.setCheck, styles.colCheck, row.done && styles.setCheckDone]} onPress={() => toggleSetDone(ex.id, i)} hitSlop={6}>
                                  <TrCheckIcon size={17} color={row.done ? colors.bg : colors.neutral500} />
                                </Pressable>
                              )}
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
                    <Pressable style={styles.expAddBtn} onPress={() => addSetTo(ex.id)}>
                      <TrPlusIcon size={16} color={colors.text} />
                      <Text style={styles.expAddBtnText}>Add Set</Text>
                    </Pressable>
                  </Animated.View>
                )}
              </Animated.View>
            );
          })}
          {editingExercises && (
            <Pressable style={styles.addExBtn} onPress={() => openAddExercise(activeSessionKey)}>
              <Text style={styles.addExBtnText}>+ Add Exercise</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      {!workout.active && (
        <View style={styles.footer}>
          <Pressable style={styles.startBtn} onPress={startWorkout}>
            <TrPlayIcon size={16} color={colors.bg} />
            <Text style={styles.startBtnText}>Start workout</Text>
          </Pressable>
        </View>
      )}

      <SwapExerciseSheet />
      <AddExerciseSheet />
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
  lastTimeBox: { gap: 4, paddingVertical: 4, paddingHorizontal: 4 },
  lastTimeLabel: { fontSize: 10.5, letterSpacing: 0.6, color: colors.neutral500, fontFamily: fonts.semiBold },
  lastTimeText: { fontSize: 13.5, lineHeight: 20, color: colors.text, fontFamily: fonts.medium },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  cancelText: { fontSize: 14.5, color: colors.neutral500, fontFamily: fonts.regular },
  finishBtn: { backgroundColor: colors.text, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 16 },
  finishBtnText: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.bg },
  iconBtnRound: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 16 },
  kicker: { fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase', color: colors.accent200, marginBottom: 2, fontFamily: fonts.regular },
  h1: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: -0.4, color: colors.text, lineHeight: 36 },
  renameHint: { fontSize: 11.5, color: colors.neutral500, marginTop: 4, fontFamily: fonts.regular },
  renameInput: { width: '100%', backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 16, fontSize: 16, color: colors.text, fontFamily: fonts.medium },
  renameError: { fontSize: 12.5, color: colors.red, fontFamily: fonts.regular },
  renameSave: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.text, borderRadius: 999, paddingVertical: 15 },
  renameSaveText: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.bg },
  pillsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.surface, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 13 },
  pillText: { fontSize: 11.5, fontFamily: fonts.semiBold, color: colors.text },
  pillAccent: { backgroundColor: 'rgba(226,135,47,0.12)' },
  pillAccentText: { color: colors.strength },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  link: { fontSize: 12, color: colors.accent200, fontFamily: fonts.regular },
  exWrap: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  exPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, paddingHorizontal: 20 },
  exName: { fontFamily: fonts.medium, fontSize: 15, color: colors.text, flexShrink: 1 },
  exRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exSets: { fontSize: 13, color: colors.neutral500, fontFamily: fonts.regular },
  exDel: { padding: 6 },
  exIconBtn: { padding: 4 },
  exExpand: { paddingHorizontal: 10, paddingBottom: 16, paddingTop: 12, gap: 8, borderTopWidth: 1, borderTopColor: colors.divider },
  // Column sizes shared by the header and every row so they line up exactly.
  colSet: { width: 38 },
  colPrev: { flex: 1.25, textAlign: 'center' },
  colInput: { flex: 1 },
  colCheck: { width: 38 },
  setHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  setHeadText: { fontSize: 11, letterSpacing: 0.6, color: colors.neutral500, fontFamily: fonts.semiBold, textAlign: 'center' },
  setHeadIconText: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  setBadge: { height: 38, borderRadius: 11, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  setBadgeText: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  setPrev: { fontSize: 15, color: colors.neutral500, fontFamily: fonts.medium },
  numBox: { height: 38, borderRadius: 12, borderWidth: 1, borderColor: colors.neutral400, backgroundColor: colors.bg, justifyContent: 'center' },
  numBoxFresh: { borderWidth: 2, borderColor: colors.text },
  numInput: { textAlign: 'center', fontFamily: fonts.semiBold, fontSize: 17, padding: 0, width: '100%' },
  setCheck: { height: 38, borderRadius: 11, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  setCheckDone: { backgroundColor: colors.green },
  noSets: { fontSize: 12.5, color: colors.neutral500, paddingVertical: 4, fontFamily: fonts.regular },
  expAddBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, marginTop: 4, borderRadius: 14, backgroundColor: colors.bg },
  expAddBtnText: { fontSize: 14.5, color: colors.text, fontFamily: fonts.semiBold },
  addExBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.neutral400, borderStyle: 'dashed' },
  addExBtnText: { fontSize: 13.5, color: colors.neutral500, fontFamily: fonts.semiBold },
  footer: { paddingHorizontal: 20, paddingBottom: 14 },
  startBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.text, borderRadius: 999, paddingVertical: 15 },
  startBtnText: { fontFamily: fonts.medium, fontSize: 14.5, color: colors.bg },
});
