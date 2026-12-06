import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SwapExerciseSheet } from '@/components/tracker/SwapExerciseSheet';
import { AddExerciseSheet } from '@/components/tracker/AddExerciseSheet';
import { Sheet } from '@/components/tracker/Sheet';
import { Swipeable } from 'react-native-gesture-handler';
import { ExerciseInfoSheet } from '@/components/tracker/ExerciseInfoSheet';
import { ArrangeExercisesSheet } from '@/components/tracker/ArrangeSheets';
import { TrCheckIcon, TrChevDownIcon, TrChevLeftIcon, TrInfoIcon, TrPlayIcon, TrTrashIcon } from '@/icons';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { fmtClock } from '@/engine/trackerFormat';
import { useTrackerStore, SessionExercise } from '@/store/trackerStore';
import { useProgramInfo } from '@/hooks/useProgramInfo';
import { liftTarget } from '@/engine/programEngine';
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
  } = useTrackerStore();

  const [finishing, setFinishing] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [restPickerOpen, setRestPickerOpen] = useState(false);
  const [infoName, setInfoName] = useState<string | null>(null);
  const [arrangeOpen, setArrangeOpen] = useState(false);
  const programPlan = useProgramInfo().plan;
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

  // The "⋯" on an expanded exercise: everything that used to live behind the Edit toggle.
  const openExerciseMenu = (ex: SessionExercise) => {
    Alert.alert(ex.name, undefined, [
      { text: 'View progress', onPress: () => viewExercise(ex) },
      { text: 'Swap exercise', onPress: () => openSwapExercise(activeSessionKey, ex.id) },
      { text: skippedExercises.includes(ex.id) ? 'Turn back on' : 'Skip today', onPress: () => toggleSkip(ex) },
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
  const todayExercises = sess.exercises.filter((e) => !skippedExercises.includes(e.id));
  const doneExercises = todayExercises.filter((e) => (sets[e.id] || []).length > 0 && (sets[e.id] || []).every((r) => r.done)).length;
  const progressPct = todayExercises.length ? Math.round((doneExercises / todayExercises.length) * 100) : 0;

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
            <View style={styles.topCenter}>
              <Text style={styles.elapsed}>{fmtClock(workout.seconds)}</Text>
              <Text style={styles.topCaption}>WORKOUT</Text>
            </View>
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

      {workout.active && (
        <View style={styles.progressWrap}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {doneExercises} of {todayExercises.length} exercises
          </Text>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View>
          <Pressable onPress={openRename} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Rename workout ${activeSessionKey}`}>
            <Text style={styles.h1}>{activeSessionKey}</Text>
          </Pressable>
          <Text style={styles.meta}>
            {[...sess.muscleGroups.map((m) => m.name), `${sess.duration} min`, ...(workout.active ? [] : [`${sess.exercises.length} exercises`])].join(' · ')}
          </Text>
          <View style={styles.chipRow}>
            {workout.active && (
              <Pressable style={styles.restChip} onPress={() => setRestPickerOpen(true)} accessibilityRole="button" accessibilityLabel="Choose the rest time">
                <Text style={styles.restChipText}>Rest {fmtClock(restTimer.duration)} after each set</Text>
              </Pressable>
            )}
            {sess.exercises.length > 1 && (
              <Pressable style={styles.restChip} onPress={() => setArrangeOpen(true)} accessibilityRole="button" accessibilityLabel="Reorder or skip exercises">
                <Text style={styles.restChipText}>Arrange</Text>
              </Pressable>
            )}
          </View>
        </View>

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
                {/* Tap to open or close; hold for View progress, Swap and Remove. */}
                <Pressable
                  style={styles.cardHead}
                  onPress={() => (skipped ? toggleSkip(ex) : toggleExpandExercise(ex.id))}
                  onLongPress={() => openExerciseMenu(ex)}
                  delayLongPress={450}
                  accessibilityHint="Hold for more options"
                >
                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={styles.exNameRow}>
                      {complete && <TrCheckIcon size={15} color={colors.green} />}
                      <Text style={[styles.exName, isExpanded && styles.exNameOpen]} numberOfLines={1}>
                        {ex.name}
                      </Text>
                      <Pressable hitSlop={10} onPress={() => setInfoName(ex.name)} style={styles.infoBtn} accessibilityRole="button" accessibilityLabel={`How to do ${ex.name}`}>
                        <TrInfoIcon size={16} color={colors.neutral500} />
                      </Pressable>
                    </View>
                    {/* What the program asks for this week */}
                    {(() => {
                      const t = liftTarget(programPlan, activeSessionKey, ex.name);
                      return t && !skipped ? (
                        <Text style={styles.exTarget} numberOfLines={2}>
                          {t.sets} × {t.reps}
                          {t.note ? ` · ${t.note}` : ''}
                        </Text>
                      ) : null;
                    })()}
                  </View>
                  <View style={styles.cardHeadRight}>
                    {skipped ? (
                      <Text style={styles.exCount}>Off today · tap to turn on</Text>
                    ) : (
                      <Text style={styles.exCount}>{isExpanded ? `${doneCount} of ${totalSets}` : `${doneCount}/${totalSets}`}</Text>
                    )}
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
                          const valueColor = isCurrent ? colors.bg : row.done ? colors.neutral500 : row.touched ? colors.text : colors.neutral500;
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
                            <View style={styles.setRow}>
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
            <Pressable onPress={handleCancel} disabled={finishing} style={styles.discardBtn} hitSlop={6}>
              <Text style={styles.discardText}>Discard workout</Text>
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

      {/* While a rest is counting down, a card floats in the middle of the screen. It starts by itself when you check off a set. */}
      {workout.active && restTimer.status !== 'idle' && (
        <View style={styles.restFloat} pointerEvents="box-none">
          <View style={styles.restCard}>
            <Text style={styles.restCardLabel}>{restBusy ? 'RESTING' : 'PAUSED'}</Text>
            <Text style={styles.restCardTime}>{fmtClock(restTimer.remaining)}</Text>
            <View style={styles.restCardRow}>
              <Pressable style={styles.nudgeBtn} onPress={() => nudgeRestTimer(-15)} disabled={!restBusy} accessibilityLabel="15 seconds shorter">
                <Text style={[styles.nudgeText, !restBusy && styles.nudgeOff]}>–15s</Text>
              </Pressable>
              <Pressable style={styles.nudgeBtn} onPress={() => nudgeRestTimer(15)} disabled={!restBusy} accessibilityLabel="15 seconds longer">
                <Text style={[styles.nudgeText, !restBusy && styles.nudgeOff]}>+15s</Text>
              </Pressable>
            </View>
            <View style={styles.restCardRow}>
              <Pressable style={styles.ghostBtn} onPress={restBusy ? pauseRestTimer : resumeRestTimer}>
                <Text style={styles.ghostBtnText}>{restBusy ? 'Pause' : 'Resume'}</Text>
              </Pressable>
              <Pressable style={styles.restBtn} onPress={finishRestTimer}>
                <Text style={styles.restBtnText}>Skip</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      <SwapExerciseSheet />
      <AddExerciseSheet />
      <ArrangeExercisesSheet sessionKey={activeSessionKey} visible={arrangeOpen} onClose={() => setArrangeOpen(false)} />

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
        {restTimer.status === 'idle' && (
          <Pressable
            style={styles.ghostWide}
            onPress={() => {
              startRestTimer();
              setRestPickerOpen(false);
            }}
          >
            <Text style={styles.ghostBtnText}>Start a rest now</Text>
          </Pressable>
        )}
        <Pressable style={styles.renameSave} onPress={() => setRestPickerOpen(false)}>
          <Text style={styles.renameSaveText}>Done</Text>
        </Pressable>
      </Sheet>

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
  topCenter: { alignItems: 'center', gap: 3 },
  elapsed: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text, fontVariant: ['tabular-nums'] },
  topCaption: { fontFamily: fonts.medium, fontSize: 11, letterSpacing: 1.6, color: colors.neutral500 },
  finishBtn: { backgroundColor: colors.text, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 22, minWidth: 82, alignItems: 'center' },
  finishBtnText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.bg },
  iconBtnRound: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.neutral200, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 24, gap: 22 },
  h1: { fontFamily: fonts.bold, fontSize: 38, letterSpacing: -0.6, color: colors.text, lineHeight: 42 },
  meta: { fontSize: 14, color: colors.neutral500, marginTop: 6, fontFamily: fonts.regular },
  tags: { fontSize: 14, color: colors.strength, marginTop: 4, fontFamily: fonts.medium },
  renameInput: { width: '100%', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 16, fontSize: 16, color: colors.text, fontFamily: fonts.medium },
  renameError: { fontSize: 12.5, color: colors.red, fontFamily: fonts.regular },
  renameSave: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.text, borderRadius: 999, paddingVertical: 15 },
  renameSaveText: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.bg },
  card: { backgroundColor: '#141416', borderRadius: 26, overflow: 'hidden' },
  cardOpen: { backgroundColor: '#1c1c1f' },
  cardDone: { opacity: 0.6 },
  progressWrap: { paddingHorizontal: 20, paddingTop: 10, gap: 6 },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: '#1c1c1f', overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: colors.text },
  progressText: { fontSize: 11.5, color: colors.neutral500, fontFamily: fonts.regular },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 20, paddingHorizontal: 22, gap: 12 },
  cardHeadRight: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  exNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  exTarget: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.subtle },
  infoBtn: { padding: 2 },
  exName: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 17, color: colors.text },
  exNameOpen: { fontFamily: fonts.semiBold },
  exCount: { fontSize: 15, color: colors.neutral500, fontFamily: fonts.regular, fontVariant: ['tabular-nums'] },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2c2c31' },
  dotDone: { backgroundColor: colors.green },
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
  setNum: { fontFamily: fonts.medium, fontSize: 16, color: colors.neutral500 },
  setNumDone: { color: colors.text },
  setPrev: { fontSize: 15, color: colors.neutral500, fontFamily: fonts.regular },
  numBox: { height: 48, borderRadius: 14, backgroundColor: '#26262a', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  numBoxDone: { backgroundColor: '#26262a' },
  numBoxCurrent: { backgroundColor: '#ededef', borderColor: '#ededef' },
  numInput: { textAlign: 'center', fontFamily: fonts.semiBold, fontSize: 18, padding: 0, width: '100%' },
  setCheck: { height: 44, width: 44, borderRadius: 22, borderWidth: 1.5, borderColor: '#3a3a3f', alignItems: 'center', justifyContent: 'center' },
  setCheckDone: { backgroundColor: colors.green, borderColor: colors.green },
  noSets: { fontSize: 12.5, color: colors.neutral500, paddingVertical: 4, paddingHorizontal: 8, fontFamily: fonts.regular },
  addSetBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  addSetText: { fontSize: 14.5, color: colors.neutral500, fontFamily: fonts.medium },
  addExBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 28, borderRadius: 26, borderWidth: 1.5, borderColor: '#2a2a2e', borderStyle: 'dashed' },
  addExBtnText: { fontSize: 16, color: colors.neutral500, fontFamily: fonts.medium },
  discardBtn: { alignItems: 'center', paddingVertical: 10 },
  discardText: { fontSize: 15, color: colors.red, fontFamily: fonts.medium },
  swipeDelete: { width: 64, height: 48, marginLeft: 8, borderRadius: 14, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swipeDeleteEx: { width: 92, marginLeft: 10, borderRadius: 26, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', gap: 4 },
  swipeDeleteExText: { fontFamily: fonts.medium, fontSize: 12, color: '#ededef' },
  restChip: { alignSelf: 'flex-start', marginTop: 12, backgroundColor: '#141416', borderWidth: 1, borderColor: '#242428', borderRadius: 999, paddingVertical: 7, paddingHorizontal: 14 },
  restChipText: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.accent200 },
  restFloat: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', zIndex: 25 },
  restCard: { width: 250, backgroundColor: '#141416', borderWidth: 1, borderColor: 'rgba(34,197,94,0.38)', borderRadius: 28, paddingVertical: 22, paddingHorizontal: 18, alignItems: 'center', gap: 12, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  restCardLabel: { fontFamily: fonts.medium, fontSize: 11, letterSpacing: 1.6, color: colors.neutral500 },
  restCardTime: { fontFamily: fonts.semiBold, fontSize: 54, color: colors.text, fontVariant: ['tabular-nums'], lineHeight: 60 },
  restCardRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nudgeBtn: { backgroundColor: colors.neutral200, borderRadius: 999, paddingVertical: 9, paddingHorizontal: 18 },
  nudgeText: { fontFamily: fonts.semiBold, fontSize: 13.5, color: colors.text },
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
