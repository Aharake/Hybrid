import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddExerciseSheet } from '@/components/tracker/AddExerciseSheet';
import { ConfirmDeleteCard } from '@/components/tracker/ConfirmDeleteCard';
import { ReorderList } from '@/components/tracker/ReorderList';
import { TrChevLeftIcon, TrPencilIcon, TrPlusIcon, TrTrashIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { DAY_FULL_MAP, DAY_LABELS, FULL_TO_DAY_LABEL, type DayLabel } from '@/engine/calendar';
import { liftTarget } from '@/engine/programEngine';
import { useTrackerStore } from '@/store/trackerStore';
import { useProgramInfo } from '@/hooks/useProgramInfo';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const ROW_H = 72;
const CORAL = '#ff6b6b';

// Edit workout: its name, the day it sits on and its exercises. Changes apply as you make
// them; Done closes the screen.
export function EditWorkoutScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { sessionKey } = useRoute<RouteProp<TrackerStackParamList, 'EditWorkout'>>().params;
  const { sessions, runSessions, restTimer, renameSession, setSessionDay, deleteSession, deleteExercise, reorderExercises, setExerciseSets, openAddExercise } = useTrackerStore();
  const program = useProgramInfo();
  const [key, setKey] = useState(sessionKey);
  const [name, setName] = useState(sessionKey);
  const [confirm, setConfirm] = useState(false);
  const sess = sessions[key];

  // The workout was deleted from somewhere else.
  useEffect(() => {
    if (!sess) navigation.goBack();
  }, [sess, navigation]);

  const items = useMemo(() => (sess ? sess.exercises.map((e) => ({ id: e.id })) : []), [sess]);
  if (!sess) return null;

  const mine = FULL_TO_DAY_LABEL[sess.day] as DayLabel | undefined;
  const takenBy = (d: DayLabel) => Object.keys(sessions).some((k) => k !== key && sessions[k].day === DAY_FULL_MAP[d]);

  // Returns false (after saying why) when the new name can't be used.
  const commitName = (): boolean => {
    const next = name.trim();
    if (!next || next === key) {
      setName(key);
      return true;
    }
    const res = renameSession(key, next);
    if (!res.ok) {
      Alert.alert("Couldn't rename it", res.error ?? 'Try another name.');
      return false;
    }
    setKey(next);
    setName(next);
    return true;
  };

  const done = () => {
    if (commitName()) navigation.goBack();
  };

  const changeSets = (exId: string, label: string, current: number) =>
    Alert.alert(label, `${current} ${current === 1 ? 'set' : 'sets'}`, [
      { text: 'One fewer set', onPress: () => setExerciseSets(key, exId, current - 1) },
      { text: 'One more set', onPress: () => setExerciseSets(key, exId, current + 1) },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const rest = mine && !runSessions[mine] ? `${sess.day} becomes a rest day. ` : '';

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable style={styles.round} onPress={done} accessibilityLabel="Back">
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Edit workout</Text>
        <Pressable style={styles.done} onPress={done} accessibilityRole="button">
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text style={styles.overline}>WORKOUT NAME</Text>
        <View style={styles.nameBox}>
          <TextInput style={styles.nameInput} value={name} onChangeText={setName} onBlur={commitName} maxLength={40} returnKeyType="done" onSubmitEditing={commitName} placeholder="Name your workout" placeholderTextColor={colors.neutral500} />
          <TrPencilIcon size={16} color={colors.muted} />
        </View>

        <Text style={styles.overline}>DAY</Text>
        <View style={styles.days}>
          {DAY_LABELS.map((d) => {
            const on = mine === d;
            const taken = takenBy(d);
            const run = !!runSessions[d] && !runSessions[d]?.paused;
            return (
              <View key={d} style={styles.dayCol}>
                <Pressable
                  style={[styles.dayCircle, on && styles.dayOn, taken && styles.dayTaken]}
                  disabled={taken}
                  onPress={() => setSessionDay(key, on ? null : d)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on, disabled: taken }}
                  accessibilityLabel={`${DAY_FULL_MAP[d]}${taken ? ', already has a workout' : ''}`}
                >
                  <Text style={[styles.dayText, on && { color: colors.onLight }, taken && { color: colors.muted }]}>{d[0]}</Text>
                </Pressable>
                <View style={[styles.pip, run ? { backgroundColor: colors.running } : taken ? { backgroundColor: colors.neutral500 } : null]} />
              </View>
            );
          })}
        </View>
        <Text style={styles.hint}>{mine ? `Every ${sess.day}` : 'Not on your schedule yet'} · grey days already have a workout</Text>

        <View style={styles.sectionHead}>
          <Text style={styles.overline}>EXERCISES</Text>
          <Text style={styles.counts}>
            {sess.exercises.length} · ~{sess.duration} min
          </Text>
        </View>
        {sess.exercises.length > 0 && (
          <View style={styles.list}>
            <ReorderList
              items={items}
              rowHeight={ROW_H}
              onReorder={(ids) => reorderExercises(key, ids)}
              renderItem={(item, grip) => {
                const ex = sess.exercises.find((e) => e.id === item.id);
                if (!ex) return null;
                const t = liftTarget(program.plan, key, ex.name);
                const index = sess.exercises.indexOf(ex);
                return (
                  <View style={[styles.exRow, index > 0 && styles.exDivider]}>
                    <Pressable style={styles.minus} onPress={() => deleteExercise(key, ex.id)} accessibilityRole="button" accessibilityLabel={`Remove ${ex.name}`}>
                      <View style={styles.minusBar} />
                    </Pressable>
                    <Pressable style={{ flex: 1, gap: 2 }} onPress={() => changeSets(ex.id, ex.name, ex.sets)} accessibilityHint="Change the number of sets">
                      <Text style={styles.exName} numberOfLines={1}>
                        {ex.name}
                      </Text>
                      <Text style={styles.exSub}>
                        {t ? `${ex.sets} × ${t.reps}` : `${ex.sets} ${ex.sets === 1 ? 'set' : 'sets'}`} · rest {restTimer.duration} s
                      </Text>
                    </Pressable>
                    {grip}
                  </View>
                );
              }}
            />
          </View>
        )}

        <Pressable style={styles.add} onPress={() => openAddExercise(key)} accessibilityRole="button">
          <TrPlusIcon size={18} color={colors.text} />
          <Text style={styles.addText}>Add exercise</Text>
        </Pressable>

        <Pressable style={styles.delete} onPress={() => setConfirm(true)} accessibilityRole="button">
          <TrTrashIcon size={17} color={CORAL} />
          <Text style={styles.deleteText}>Delete workout</Text>
        </Pressable>
      </ScrollView>

      <AddExerciseSheet />
      <ConfirmDeleteCard
        visible={confirm}
        title={`Delete "${key}"?`}
        message={`${rest}Your past ${key} sessions stay in your history.`}
        confirmLabel="Delete workout"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          deleteSession(key);
          navigation.goBack();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  done: { height: 40, paddingHorizontal: 20, borderRadius: 20, backgroundColor: colors.text, justifyContent: 'center' },
  doneText: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.onLight },
  scroll: { padding: 16, gap: 10, paddingBottom: 40 },
  overline: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.6, color: colors.muted, marginTop: 8 },
  nameBox: { flexDirection: 'row', alignItems: 'center', height: 56, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 },
  nameInput: { flex: 1, fontFamily: fonts.semiBold, fontSize: 20, color: colors.text, padding: 0 },
  days: { flexDirection: 'row', gap: 6 },
  dayCol: { flex: 1, alignItems: 'center', gap: 6 },
  dayCircle: { width: '100%', aspectRatio: 1, borderRadius: 999, borderWidth: 1.5, borderColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: colors.green, borderColor: colors.green },
  dayTaken: { backgroundColor: colors.raised, borderColor: colors.raised },
  dayText: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  pip: { width: 6, height: 6, borderRadius: 3 },
  hint: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  counts: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted, marginTop: 8 },
  list: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 26, paddingHorizontal: 12, overflow: 'hidden' },
  exRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 6 },
  exDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  minus: { width: 38, height: 38, borderRadius: 19, backgroundColor: CORAL, alignItems: 'center', justifyContent: 'center' },
  minusBar: { width: 14, height: 3, borderRadius: 2, backgroundColor: '#1a0a0a' },
  exName: { fontFamily: fonts.semiBold, fontSize: 20, color: colors.text },
  exSub: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  add: { height: 60, borderRadius: 22, backgroundColor: colors.raised, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 4 },
  addText: { fontFamily: fonts.semiBold, fontSize: 18, color: colors.text },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 18 },
  deleteText: { fontFamily: fonts.semiBold, fontSize: 18, color: CORAL },
});
