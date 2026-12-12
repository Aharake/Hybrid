import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SwapExerciseSheet } from '@/components/tracker/SwapExerciseSheet';
import { AddExerciseSheet } from '@/components/tracker/AddExerciseSheet';
import { Sheet } from '@/components/tracker/Sheet';
import { Swipeable } from 'react-native-gesture-handler';
import { ExerciseInfoSheet } from '@/components/tracker/ExerciseInfoSheet';
import { ActionSheetCard, type SheetAction } from '@/components/tracker/ActionSheetCard';
import { RestTimerModal } from '@/components/tracker/RestTimerModal';
import { ReorderList } from '@/components/tracker/ReorderList';
import Svg, { Circle, Path } from 'react-native-svg';
import { TrChartIcon, TrCheckIcon, TrChevDownIcon, TrChevLeftIcon, TrInfoIcon, TrPlayIcon, TrSwapIcon, TrTrashIcon } from '@/icons';
import { setProgress } from '@/engine/setProgress';
import { DAY_LABELS, FULL_TO_DAY_LABEL } from '@/engine/calendar';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { fmtClock } from '@/engine/trackerFormat';
import { useTrackerStore, SessionExercise } from '@/store/trackerStore';
import { useProgramInfo } from '@/hooks/useProgramInfo';
import { liftTarget } from '@/engine/programEngine';
import { weightToKg, weightUnitLabel, weightValueAuto, fmtWeightAuto } from '@/engine/units';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const EDIT_ROW_H = 88;
const CORAL = '#ff6b6b';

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
    toggleExpandExercise,
    updateSet,
    removeSet,
    toggleSetDone,
    workoutLogs,
    addSetTo,
    deleteExercise,
    skippedExercises,
    toggleExerciseSkipped,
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
    nudgeRestTimer,
    startRestTimer,
    pauseRestTimer,
    resumeRestTimer,
    finishRestTimer,
    reorderExercises,
    restSecondsFor,
  } = useTrackerStore();

  const [renameOpen, setRenameOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [restPickerOpen, setRestPickerOpen] = useState(false);
  const [infoName, setInfoName] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [menuFor, setMenuFor] = useState<SessionExercise | null>(null);
  const program = useProgramInfo();
  const programPlan = program.plan;
  const runSessions = useTrackerStore((s) => s.runSessions);
  const swipeRefs = useRef<Record<string, Swipeable | null>>({});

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
  // The heaviest weight ever saved for each exercise: beating it shows a PR badge.
  const bestWeight = useMemo(() => {
    const best: Record<string, number> = {};
    workoutLogs.forEach((log) =>
      log.sets.forEach((st) => {
        const k = st.exerciseName.toLowerCase();
        best[k] = Math.max(best[k] ?? 0, st.weight);
      }),
    );
    return best;
  }, [workoutLogs]);
  const sess = sessions[activeSessionKey];

  // One exercise is open at a time. When the workout starts, the first one opens; when an
  // exercise gets its last set checked off it closes and the next one still to do opens.
  // (Tap any card to open or close it yourself.)
  const autoOpened = useRef(false);
  const completedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!workout.active) {
      autoOpened.current = false;
      completedRef.current = new Set();
      return;
    }
    if (!sess || !sess.exercises.length) return;
    const skipped = useTrackerStore.getState().skippedExercises;
    const complete = (id: string) => {
      if (skipped.includes(id)) return true;
      const r = sets[id] || [];
      return r.length > 0 && r.every((x) => x.done);
    };
    if (!autoOpened.current) {
      autoOpened.current = true;
      completedRef.current = new Set(sess.exercises.filter((e) => complete(e.id)).map((e) => e.id));
      const first = sess.exercises.find((e) => !complete(e.id)) ?? sess.exercises[0];
      useTrackerStore.setState({ expandedExercises: [first.id] });
      return;
    }
    const nowComplete = new Set(sess.exercises.filter((e) => complete(e.id)).map((e) => e.id));
    const justFinished = sess.exercises.find((e) => nowComplete.has(e.id) && !completedRef.current.has(e.id));
    completedRef.current = nowComplete;
    if (!justFinished) return;
    const at = sess.exercises.findIndex((e) => e.id === justFinished.id);
    const next = sess.exercises.slice(at + 1).find((e) => !nowComplete.has(e.id)) ?? sess.exercises.find((e) => !nowComplete.has(e.id));
    const stillOpen = useTrackerStore.getState().expandedExercises.filter((id) => id !== justFinished.id);
    useTrackerStore.setState({ expandedExercises: next && !stillOpen.includes(next.id) ? [...stillOpen, next.id] : stillOpen });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workout.active, sets]);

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

  // Switch an exercise off for today (or back on). If it was the open one, the next
  // exercise still to do opens instead.
  const toggleSkip = (ex: SessionExercise) => {
    const turningOff = !skippedExercises.includes(ex.id);
    toggleExerciseSkipped(ex.id);
    if (!turningOff) return;
    const open = useTrackerStore.getState().expandedExercises;
    if (!open.includes(ex.id)) return;
    const skippedNow = [...skippedExercises, ex.id];
    const at = sess.exercises.findIndex((e) => e.id === ex.id);
    const todo = (e: SessionExercise) => {
      if (skippedNow.includes(e.id)) return false;
      const r = sets[e.id] || [];
      return !(r.length > 0 && r.every((x) => x.done));
    };
    const next = sess.exercises.slice(at + 1).find(todo) ?? sess.exercises.find(todo);
    const rest = open.filter((id) => id !== ex.id);
    useTrackerStore.setState({ expandedExercises: next && !rest.includes(next.id) ? [...rest, next.id] : rest });
  };

  // Swipe a whole exercise left to delete it. Asks first only if sets were already
  // logged for it in this session (those would be lost).
  const swipeDeleteExercise = (ex: SessionExercise) => {
    const hasLogged = (sets[ex.id] || []).some((r) => r.done || r.touched);
    const remove = () => {
      swipeRefs.current[`ex:${ex.id}`]?.close();
      deleteExercise(activeSessionKey, ex.id);
    };
    if (!hasLogged) {
      remove();
      return;
    }
    Alert.alert(`Remove ${ex.name}?`, "Sets you've logged for it in this session will be removed too.", [
      { text: 'Keep it', style: 'cancel', onPress: () => swipeRefs.current[`ex:${ex.id}`]?.close() },
      { text: 'Remove', style: 'destructive', onPress: remove },
    ]);
  };

  // Swipe a set row left to reveal the delete button. The row is closed first, because
  // rows are keyed by position and the next set would otherwise inherit the open state.
  const deleteSet = (exId: string, index: number) => {
    swipeRefs.current[`${exId}:${index}`]?.close();
    removeSet(exId, index);
  };

  const handleCancel = () => {
    Alert.alert('Discard this workout?', "Sets you've logged in this session won't be saved.", [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: cancelWorkout },
    ]);
  };

  const openFinish = (includeUnchecked: boolean) => navigation.navigate('FinishWorkout', { includeUnchecked });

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
          ...(checked > 0 ? [{ text: 'Skip them', onPress: () => openFinish(false) }] : []),
          { text: 'Save them too', onPress: () => openFinish(true) },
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
    openFinish(false);
  };

  const restBusy = restTimer.status === 'running';
  const todayExercises = sess.exercises.filter((e) => !skippedExercises.includes(e.id));
  const isComplete = (id: string) => (sets[id] || []).length > 0 && (sets[id] || []).every((r) => r.done);
  const doneExercises = todayExercises.filter((e) => isComplete(e.id)).length;
  const { done: doneSets, total: totalSetCount } = setProgress(sess, sets, skippedExercises);
  const progressPct = totalSetCount ? Math.round((doneSets / totalSetCount) * 100) : 0;

  // The exercise being worked on (the open one, else the first still to do) and the one after it.
  const current = todayExercises.find((e) => expandedExercises.includes(e.id) && !isComplete(e.id)) ?? todayExercises.find((e) => !isComplete(e.id));
  const upNextId = workout.active && current
    ? todayExercises.slice(todayExercises.indexOf(current) + 1).find((e) => !isComplete(e.id) && !expandedExercises.includes(e.id))?.id
    : undefined;
  const nextSetNum = current ? (sets[current.id] || []).filter((r) => r.done).length + 1 : 0;
  const restTotal = restTimer.total ?? restTimer.duration;
  const restPct = restTotal ? Math.max(0, Math.min(100, (restTimer.remaining / restTotal) * 100)) : 0;

  // "Muscle gain · Week 3 · Day 3" above the title.
  const trainingDays = DAY_LABELS.filter((d) => runSessions[d] || Object.values(sessions).some((s) => !s.paused && FULL_TO_DAY_LABEL[s.day] === d));
  const dayNumber = trainingDays.indexOf(FULL_TO_DAY_LABEL[sess.day]) + 1;
  const subtitle = program.def ? `Week ${program.week}${dayNumber > 0 ? ` · Day ${dayNumber}` : ''}` : `${sess.exercises.length} exercises · ${sess.duration} min`;

  // The line under an exercise's name.
  const targetLine = (ex: SessionExercise, expanded: boolean) => {
    const rows = sets[ex.id] || [];
    const done = rows.filter((r) => r.done).length;
    const total = rows.length || ex.sets;
    if (skippedExercises.includes(ex.id)) return 'Off today · tap to turn on';
    if (expanded && workout.active) return `Set ${Math.min(done + 1, total)} of ${total} · rest ${fmtClock(restSecondsFor(ex.id))}`;
    if (done > 0) return done >= total ? `All ${total} sets done` : `${done} of ${total} sets done`;
    const t = liftTarget(programPlan, activeSessionKey, ex.name);
    const lastKg = previousSets[ex.name.toLowerCase()]?.sets[0]?.weight ?? ex.previous;
    return [t ? `${t.sets} × ${t.reps}` : `${total} ${total === 1 ? 'set' : 'sets'}`, ...(lastKg ? [`last ${fmtWeightAuto(lastKg, unitSystem)}`] : []), ...(t?.note ? [t.note] : [])].join(' · ');
  };

  const removeExerciseConfirm = (ex: SessionExercise) =>
    Alert.alert(`Remove ${ex.name}?`, "Sets you've logged for it in this session will be removed too.", [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteExercise(activeSessionKey, ex.id) },
    ]);

  // The dots on an exercise.
  const menuActions = (ex: SessionExercise): SheetAction[] => [
    { label: 'How to do it', icon: <TrInfoIcon size={22} color={colors.text} />, onPress: () => (setMenuFor(null), setInfoName(ex.name)) },
    { label: 'View progress', icon: <TrChartIcon size={22} color={colors.text} />, onPress: () => (setMenuFor(null), viewExercise(ex)) },
    { label: 'Swap exercise', icon: <TrSwapIcon size={22} color={colors.text} />, onPress: () => (setMenuFor(null), openSwapExercise(activeSessionKey, ex.id)) },
    { label: skippedExercises.includes(ex.id) ? 'Turn back on' : 'Skip today', icon: <SkipIcon />, onPress: () => (setMenuFor(null), toggleSkip(ex)) },
    { label: 'Remove exercise', icon: <TrTrashIcon size={22} color={CORAL} />, danger: true, onPress: () => (setMenuFor(null), removeExerciseConfirm(ex)) },
  ];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.topRow}>
        {workout.active ? (
          <>
            <View style={styles.topLeft}>
              {/* Minimise: the workout keeps running (timers, sets) and shows as a bar above the tab bar. */}
              <Pressable style={styles.iconBtnRound} onPress={minimize} accessibilityRole="button" accessibilityLabel="Minimise workout">
                <TrChevDownIcon size={18} color={colors.text} />
              </Pressable>
              <Pressable style={styles.iconBtnRound} onPress={() => setRestPickerOpen(true)} accessibilityRole="button" accessibilityLabel="Rest timer">
                <StopwatchIcon />
              </Pressable>
            </View>
            <Pressable style={styles.finishBtn} onPress={handleFinish} accessibilityRole="button">
              <Text style={styles.finishBtnText}>Finish</Text>
            </Pressable>
          </>
        ) : (
          <Pressable style={styles.iconBtnRound} onPress={() => navigation.goBack()}>
            <TrChevLeftIcon size={16} color={colors.text} />
          </Pressable>
        )}
      </View>

      {workout.active && (
        <View style={styles.clockBlock}>
          <Text style={styles.clock}>{fmtClock(workout.seconds)}</Text>
          <Text style={styles.clockCaption}>Workout time</Text>
        </View>
      )}

      <View style={styles.titleRow}>
        <Pressable style={{ flex: 1 }} onPress={openRename} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Rename workout ${activeSessionKey}`}>
          <Text style={styles.h1} numberOfLines={1}>
            {activeSessionKey}
          </Text>
          <Text style={styles.titleSub}>{subtitle}</Text>
        </Pressable>
        <Pressable style={[styles.editPill, editMode && styles.editPillOn]} onPress={() => setEditMode((m) => !m)} accessibilityRole="button">
          <Text style={[styles.editPillText, editMode && { color: colors.onLight }]}>{editMode ? 'Done' : 'Edit'}</Text>
        </Pressable>
      </View>

      {workout.active && (
        <View style={styles.progressWrap}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {doneSets}/{totalSetCount} sets
          </Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[styles.scroll, workout.active && restTimer.status !== 'idle' && { paddingBottom: 150 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {editMode ? (
          <View style={{ gap: 12 }}>
            <View style={styles.editHead}>
              <Text style={styles.overline}>EXERCISES</Text>
              <Text style={styles.editHint}>Hold and drag to reorder</Text>
            </View>
            <ReorderList
              items={sess.exercises.map((e) => ({ id: e.id }))}
              rowHeight={EDIT_ROW_H}
              gap={12}
              onReorder={(ids) => reorderExercises(activeSessionKey, ids)}
              renderItem={(item, grip) => {
                const ex = sess.exercises.find((e) => e.id === item.id);
                if (!ex) return null;
                return (
                  <View style={[styles.editRow, skippedExercises.includes(ex.id) && { opacity: 0.55 }]}>
                    {grip}
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.editName} numberOfLines={1}>
                        {ex.name}
                      </Text>
                      <Text style={styles.exTarget} numberOfLines={1}>
                        {targetLine(ex, false)}
                      </Text>
                    </View>
                    <Pressable style={styles.moreBtn} onPress={() => setMenuFor(ex)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`More for ${ex.name}`}>
                      <MoreDots />
                    </Pressable>
                  </View>
                );
              }}
            />
            <Pressable style={styles.addExBtn} onPress={() => openAddExercise(activeSessionKey)}>
              <Text style={styles.addExBtnText}>+ Add exercise</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {sess.exercises.map((ex) => {
              const isExpanded = expandedExercises.includes(ex.id);
              const rows = sets[ex.id] || [];
              const doneCount = rows.filter((r) => r.done).length;
              const totalSets = rows.length || ex.sets;
              const lastTime = previousSets[ex.name.toLowerCase()];
              const firstUndone = rows.findIndex((r) => !r.done);
              const complete = rows.length > 0 && rows.every((r) => r.done);
              const skipped = skippedExercises.includes(ex.id);
              return (
                <Swipeable
                  key={ex.id}
                  ref={(r) => {
                    swipeRefs.current[`ex:${ex.id}`] = r;
                  }}
                  renderRightActions={() => (
                    <Pressable style={styles.swipeDeleteEx} onPress={() => swipeDeleteExercise(ex)} accessibilityRole="button" accessibilityLabel={`Delete ${ex.name}`}>
                      <TrTrashIcon size={20} color="#ededef" />
                      <Text style={styles.swipeDeleteExText}>Delete</Text>
                    </Pressable>
                  )}
                  rightThreshold={48}
                  overshootRight={false}
                >
                  <Animated.View style={[styles.card, isExpanded && !skipped && styles.cardOpen, ((complete && !isExpanded) || skipped) && styles.cardDone]} layout={LinearTransition.duration(220)}>
                    {/* Tap to open or close; the dots open the exercise's menu. */}
                    <Pressable style={styles.cardHead} onPress={() => (skipped ? toggleSkip(ex) : toggleExpandExercise(ex.id))} accessibilityHint="Tap to open or close">
                      <View style={{ flex: 1, gap: 3 }}>
                        {ex.id === upNextId && <Text style={styles.upNext}>UP NEXT</Text>}
                        <View style={styles.exNameRow}>
                          {complete && <TrCheckIcon size={15} color={colors.green} />}
                          <Text style={[styles.exName, isExpanded && styles.exNameOpen]} numberOfLines={1}>
                            {ex.name}
                          </Text>
                        </View>
                        <Text style={styles.exTarget} numberOfLines={2}>
                          {targetLine(ex, isExpanded)}
                        </Text>
                      </View>
                      <View style={styles.cardHeadRight}>
                        {!isExpanded && !skipped && <Text style={styles.exCount}>{`${doneCount}/${totalSets}`}</Text>}
                        <Pressable style={styles.moreBtn} onPress={() => setMenuFor(ex)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`More for ${ex.name}`}>
                          <MoreDots />
                        </Pressable>
                      </View>
                    </Pressable>
                    {isExpanded && !skipped && (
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
                              const valueColor = row.done ? colors.neutral500 : isCurrent || row.touched ? colors.text : colors.neutral500;
                              const best = bestWeight[ex.name.toLowerCase()] ?? 0;
                              const isPR = best > 0 && row.weight > best && row.reps > 0 && (row.done || !!row.touched);
                              return (
                                <Swipeable
                                  key={i}
                                  ref={(r) => {
                                    swipeRefs.current[`${ex.id}:${i}`] = r;
                                  }}
                                  renderRightActions={() => (
                                    <Pressable style={styles.swipeDelete} onPress={() => deleteSet(ex.id, i)} accessibilityRole="button" accessibilityLabel={`Delete set ${i + 1}`}>
                                      <TrTrashIcon size={19} color="#ededef" />
                                    </Pressable>
                                  )}
                                  rightThreshold={36}
                                  overshootRight={false}
                                >
                                <View style={[styles.setRow, row.done && styles.setRowDone]}>
                                  <View style={styles.colSet}>
                                    <Text style={[styles.setNum, row.done && styles.setNumDone]}>{i + 1}</Text>
                                  </View>
                                  <Text style={[styles.setPrev, styles.colPrev]} numberOfLines={1} adjustsFontSizeToFit>
                                    {prevText}
                                  </Text>
                                  <View style={[styles.numBox, styles.colInput, row.done && styles.numBoxDone, isCurrent && styles.numBoxCurrent]}>
                                    <NumField
                                      style={[styles.numInput, { color: valueColor }]}
                                      editable={!row.done}
                                      value={row.weight}
                                      toText={(kg) => weightValueAuto(kg, unitSystem)}
                                      onChange={(n) => updateSet(ex.id, i, 'weight', weightToKg(n, unitSystem))}
                                      autoFocus={focusSetKey === `${ex.id}:${i}`}
                                      onFocused={clearFocusSet}
                                    />
                                    {isPR && (
                                      <View style={styles.pr}>
                                        <Text style={styles.prText}>PR</Text>
                                      </View>
                                    )}
                                  </View>
                                  <View style={[styles.numBox, styles.colInput, row.done && styles.numBoxDone, isCurrent && styles.numBoxCurrent]}>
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
                                </Swipeable>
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
                </Swipeable>
              );
            })}
            <Pressable style={styles.addExBtn} onPress={() => openAddExercise(activeSessionKey)}>
              <Text style={styles.addExBtnText}>+ Add exercise</Text>
            </Pressable>
            {workout.active && (
              <Pressable onPress={handleCancel} style={styles.discardBtn} hitSlop={6}>
                <Text style={styles.discardText}>Discard workout</Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>

      {!workout.active && (
        <View style={styles.footer}>
          <Pressable style={styles.startBtn} onPress={startWorkout}>
            <TrPlayIcon size={16} color={colors.bg} />
            <Text style={styles.startBtnText}>Start workout</Text>
          </Pressable>
        </View>
      )}

      {/* While a rest is counting down it sits along the bottom. It starts by itself when you check off a set. */}
      {workout.active && restTimer.status !== 'idle' && (
        <View style={styles.restPanel}>
          <View style={styles.restTop}>
            <Pressable onPress={restBusy ? pauseRestTimer : resumeRestTimer} accessibilityRole="button" accessibilityLabel={restBusy ? 'Pause the rest' : 'Resume the rest'}>
              <Text style={styles.restPanelLabel}>{restBusy ? (current ? `REST · NEXT: SET ${nextSetNum}` : 'REST') : 'PAUSED · TAP TO RESUME'}</Text>
              <Text style={styles.restPanelTime}>{fmtClock(restTimer.remaining)}</Text>
            </Pressable>
            <View style={styles.restButtons}>
              <Pressable style={styles.nudgeBtn} onPress={() => nudgeRestTimer(-15)} disabled={!restBusy} accessibilityLabel="15 seconds shorter">
                <Text style={[styles.nudgeText, !restBusy && styles.nudgeOff]}>−15s</Text>
              </Pressable>
              <Pressable style={styles.nudgeBtn} onPress={() => nudgeRestTimer(15)} disabled={!restBusy} accessibilityLabel="15 seconds longer">
                <Text style={[styles.nudgeText, !restBusy && styles.nudgeOff]}>+15s</Text>
              </Pressable>
              <Pressable style={styles.skipRest} onPress={finishRestTimer} accessibilityLabel="Skip the rest">
                <Text style={styles.skipRestText}>Skip</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.restTrack}>
            <View style={[styles.restFill, { width: `${restPct}%` }]} />
          </View>
        </View>
      )}

      <SwapExerciseSheet />
      <AddExerciseSheet />
      <RestTimerModal visible={restPickerOpen} onClose={() => setRestPickerOpen(false)} exerciseName={current?.name ?? null} />
      <ActionSheetCard visible={!!menuFor} title={menuFor?.name ?? ''} subtitle={menuFor ? targetLine(menuFor, false) : undefined} actions={menuFor ? menuActions(menuFor) : []} onCancel={() => setMenuFor(null)} />

      <ExerciseInfoSheet exerciseName={infoName} onClose={() => setInfoName(null)} />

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

function MoreDots() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill={colors.muted}>
      <Circle cx={5} cy={12} r={1.8} />
      <Circle cx={12} cy={12} r={1.8} />
      <Circle cx={19} cy={12} r={1.8} />
    </Svg>
  );
}

function StopwatchIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.text} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={13.5} r={7.5} />
      <Path d="M12 9.5v4l2.5 1.5M9.5 2.5h5M12 2.5V6M18.5 6.5l1.2-1.2" />
    </Svg>
  );
}

function SkipIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.text} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 5l10 7-10 7zM19 5v14" />
    </Svg>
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
  topLeft: { flexDirection: 'row', gap: 10 },
  clockBlock: { alignItems: 'center', marginTop: 6 },
  clock: { fontFamily: fonts.bold, fontSize: 64, lineHeight: 70, letterSpacing: -2, color: colors.text, fontVariant: ['tabular-nums'] },
  clockCaption: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, marginTop: 16 },
  titleSub: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted, marginTop: 2 },
  editPill: { height: 44, paddingHorizontal: 22, borderRadius: 22, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  editPillOn: { backgroundColor: colors.text },
  editPillText: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.text },
  overline: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.6, color: colors.muted },
  editHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  editHint: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  editRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 14, borderRadius: 26, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  editName: { fontFamily: fonts.semiBold, fontSize: 20, color: colors.text },
  moreBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  kicker: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, color: colors.muted, marginBottom: 6 },
  h1Sub: { fontFamily: fonts.medium, fontSize: 17, letterSpacing: 0, color: colors.subtle },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressStrong: { fontFamily: fonts.semiBold, color: colors.text },
  upNext: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1.2, color: colors.green },
  setRowDone: { backgroundColor: 'rgba(34,197,94,0.08)' },
  pr: { position: 'absolute', top: -7, right: -4, height: 16, paddingHorizontal: 5, borderRadius: 8, backgroundColor: colors.green, justifyContent: 'center' },
  prText: { fontFamily: fonts.bold, fontSize: 9, color: colors.bg },
  restPanel: { position: 'absolute', left: 16, right: 16, bottom: 24, borderRadius: 24, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, paddingVertical: 14, paddingHorizontal: 16, gap: 10, shadowColor: '#000', shadowOpacity: 0.7, shadowRadius: 20, shadowOffset: { width: 0, height: -6 }, elevation: 12 },
  restTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  restPanelLabel: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1.4, color: colors.muted },
  restPanelTime: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 32, color: colors.text, fontVariant: ['tabular-nums'] },
  restButtons: { flexDirection: 'row', gap: 8 },
  skipRest: { height: 38, paddingHorizontal: 16, borderRadius: 19, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  skipRestText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.onLight },
  restTrack: { height: 4, borderRadius: 2, backgroundColor: '#2c2c30', overflow: 'hidden' },
  restFill: { height: 4, borderRadius: 2, backgroundColor: colors.green },
  screen: { flex: 1, backgroundColor: colors.bg },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18 },
  topSide: { flex: 1, alignItems: 'flex-start' },
  topCenter: { alignItems: 'center', gap: 3 },
  elapsed: { fontFamily: fonts.bold, fontSize: 20, color: colors.text, fontVariant: ['tabular-nums'] },
  topCaption: { fontFamily: fonts.medium, fontSize: 11, letterSpacing: 1.6, color: colors.neutral500 },
  finishBtn: { height: 40, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  finishBtnText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  iconBtnRound: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 24, gap: 22 },
  h1: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: -1, color: colors.text, lineHeight: 37 },
  meta: { fontSize: 14, color: colors.neutral500, marginTop: 6, fontFamily: fonts.regular },
  tags: { fontSize: 14, color: colors.strength, marginTop: 4, fontFamily: fonts.medium },
  renameInput: { width: '100%', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 16, fontSize: 16, color: colors.text, fontFamily: fonts.medium },
  renameError: { fontSize: 12.5, color: colors.red, fontFamily: fonts.regular },
  renameSave: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.text, borderRadius: 999, paddingVertical: 15 },
  renameSaveText: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.bg },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 24, overflow: 'hidden' },
  cardOpen: { backgroundColor: colors.card },
  cardDone: { opacity: 0.6 },
  progressWrap: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 14 },
  progressTrack: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: colors.green },
  progressText: { fontSize: 14, color: colors.muted, fontFamily: fonts.regular, fontVariant: ['tabular-nums'] },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 16, gap: 12 },
  cardHeadRight: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  exNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exTarget: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.subtle },
  infoBtn: { padding: 2 },
  exName: { flexShrink: 1, fontFamily: fonts.semiBold, fontSize: 16, color: colors.text },
  exNameOpen: { fontFamily: fonts.bold, fontSize: 18 },
  exCount: { fontSize: 13, color: colors.muted, fontFamily: fonts.regular, fontVariant: ['tabular-nums'] },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2c2c31' },
  dotDone: { backgroundColor: colors.green },
  cardBody: { paddingHorizontal: 10, paddingBottom: 10, gap: 6 },
  lastTimeBox: { gap: 4, paddingVertical: 4, paddingHorizontal: 8 },
  lastTimeLabel: { fontSize: 10.5, letterSpacing: 0.6, color: colors.neutral500, fontFamily: fonts.semiBold },
  lastTimeText: { fontSize: 13.5, lineHeight: 20, color: colors.text, fontFamily: fonts.medium },
  // Column sizes shared by the header and every row so they line up exactly.
  colSet: { width: 34, alignItems: 'center' },
  colPrev: { flex: 1.2, textAlign: 'center' },
  colInput: { flex: 1 },
  colCheck: { width: 44 },
  setHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2, paddingHorizontal: 6 },
  setHeadText: { fontSize: 11, letterSpacing: 0.8, color: colors.neutral500, fontFamily: fonts.medium, textAlign: 'center' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, paddingHorizontal: 6, borderRadius: 14 },
  setNum: { fontFamily: fonts.medium, fontSize: 16, color: colors.neutral500 },
  setNumDone: { color: colors.text },
  setPrev: { fontSize: 15, color: colors.neutral500, fontFamily: fonts.regular },
  numBox: { height: 44, borderRadius: 12, backgroundColor: '#2c2c30', justifyContent: 'center', borderWidth: 1.5, borderColor: 'transparent' },
  numBoxDone: { backgroundColor: 'transparent' },
  numBoxCurrent: { borderColor: colors.text },
  numInput: { textAlign: 'center', fontFamily: fonts.semiBold, fontSize: 18, padding: 0, width: '100%' },
  setCheck: { height: 44, width: 44, borderRadius: 22, borderWidth: 1.5, borderColor: '#3a3a3f', alignItems: 'center', justifyContent: 'center' },
  setCheckDone: { backgroundColor: colors.green, borderColor: colors.green },
  noSets: { fontSize: 12.5, color: colors.neutral500, paddingVertical: 4, paddingHorizontal: 8, fontFamily: fonts.regular },
  addSetBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  addSetText: { fontSize: 14.5, color: colors.neutral500, fontFamily: fonts.medium },
  addExBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 18, borderRadius: 20, borderWidth: 1.5, borderColor: '#2a2a2e', borderStyle: 'dashed' },
  addExBtnText: { fontSize: 16, color: colors.neutral500, fontFamily: fonts.medium },
  discardBtn: { alignItems: 'center', paddingVertical: 10 },
  discardText: { fontSize: 15, color: colors.red, fontFamily: fonts.medium },
  swipeDelete: { width: 64, height: 48, marginLeft: 8, borderRadius: 14, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swipeDeleteEx: { width: 92, marginLeft: 10, borderRadius: 26, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', gap: 4 },
  swipeDeleteExText: { fontFamily: fonts.medium, fontSize: 12, color: '#ededef' },
  restChip: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 12, height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.line },
  restChipText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  restFloat: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', zIndex: 25 },
  restCard: { width: 250, backgroundColor: '#141416', borderWidth: 1, borderColor: 'rgba(34,197,94,0.38)', borderRadius: 28, paddingVertical: 22, paddingHorizontal: 18, alignItems: 'center', gap: 12, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  restCardLabel: { fontFamily: fonts.medium, fontSize: 11, letterSpacing: 1.6, color: colors.neutral500 },
  restCardTime: { fontFamily: fonts.semiBold, fontSize: 54, color: colors.text, fontVariant: ['tabular-nums'], lineHeight: 60 },
  restCardRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nudgeBtn: { height: 38, paddingHorizontal: 12, borderRadius: 19, backgroundColor: '#2c2c30', alignItems: 'center', justifyContent: 'center' },
  nudgeText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  nudgeOff: { color: colors.neutral500 },
  ghostBtn: { borderRadius: 999, borderWidth: 1, borderColor: '#2a2a2e', paddingVertical: 14, paddingHorizontal: 20 },
  ghostWide: { alignItems: 'center', borderRadius: 999, borderWidth: 1, borderColor: '#2a2a2e', paddingVertical: 14 },
  ghostBtnText: { fontFamily: fonts.semiBold, fontSize: 14.5, color: colors.text },
  restWrap: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10, backgroundColor: colors.bg },
  restBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#141416', borderWidth: 1, borderColor: '#242428', borderRadius: 999, paddingVertical: 12, paddingLeft: 26, paddingRight: 12 },
  restLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingVertical: 6 },
  restTime: { fontFamily: fonts.semiBold, fontSize: 32, color: colors.text, fontVariant: ['tabular-nums'] },
  restLabel: { fontFamily: fonts.regular, fontSize: 14, color: colors.neutral500 },
  restRight: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  restBtn: { backgroundColor: colors.green, borderRadius: 999, paddingVertical: 16, paddingHorizontal: 30, minWidth: 104, alignItems: 'center' },
  restBtnText: { fontFamily: fonts.bold, fontSize: 16, color: colors.bg },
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
