import React, { useMemo } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Sheet } from './Sheet';
import { ArrangeMetricList } from './ArrangeMetricList';
import { ReorderList } from './ReorderList';
import { TrPlusIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useTrackerStore, type SessionKey } from '@/store/trackerStore';
import { useProgramInfo } from '@/hooks/useProgramInfo';
import { liftTarget } from '@/engine/programEngine';
import { DAY_FULL_MAP, DAY_LABELS, FULL_TO_DAY_LABEL, type DayLabel } from '@/engine/calendar';

const CORAL = '#ff6b6b';
const ROW_H = 72;

// The week's sessions: drag to change their order (they swap days), switch one
// off to skip it without deleting it.
export function ArrangeWeekSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { sessions, runSessions, reorderWeek, toggleSessionPaused, toggleRunPaused } = useTrackerStore();
  // Lifts and runs in one list, in week order (lifts first when they share a day).
  const rows = [
    ...(Object.keys(sessions) as SessionKey[]).map((k) => ({ id: k as string, day: FULL_TO_DAY_LABEL[sessions[k].day] as DayLabel, label: k, off: !!sessions[k].paused, dayName: sessions[k].day })),
    ...(Object.keys(runSessions) as DayLabel[]).map((d) => ({ id: `run:${d}`, day: d, label: `Run · ${runSessions[d]?.type ?? 'Run'}`, off: !!runSessions[d]?.paused, dayName: DAY_FULL_MAP[d] })),
  ].sort((a, b) => DAY_LABELS.indexOf(a.day) - DAY_LABELS.indexOf(b.day));
  const items = rows.map((r) => ({ id: r.id, label: r.label, value: r.off ? 'Off' : r.dayName, on: !r.off }));
  const toggle = (id: string) => (id.startsWith('run:') ? toggleRunPaused(id.slice(4) as DayLabel) : toggleSessionPaused(id));
  return (
    <Sheet visible={visible} onClose={onClose} title="Arrange your week" zIndex={60}>
      <Text style={styles.hint}>Hold the grip and drag to change the order — workouts and runs swap days. Switch one off to skip it without deleting it.</Text>
      <ArrangeMetricList items={items} onReorder={reorderWeek} onToggle={toggle} />
    </Sheet>
  );
}

// One workout's exercises, the same as on Edit workout: drag the grip to reorder, the red
// minus to remove one, tap one to change its sets or skip it today (it comes back next time).
export function ArrangeExercisesSheet({ sessionKey, visible, onClose }: { sessionKey: SessionKey; visible: boolean; onClose: () => void }) {
  const { sessions, sets, skippedExercises, restTimer, reorderExercises, toggleExerciseSkipped, deleteExercise, setExerciseSets, openAddExercise } = useTrackerStore();
  const program = useProgramInfo();
  const session = sessions[sessionKey];
  const items = useMemo(() => (session ? session.exercises.map((e) => ({ id: e.id })) : []), [session]);
  if (!session) return null;

  const remove = (exId: string, name: string) => {
    const logged = (sets[exId] || []).some((r) => r.done || r.touched);
    const go = () => deleteExercise(sessionKey, exId);
    if (!logged) {
      go();
      return;
    }
    Alert.alert(`Remove ${name}?`, "Sets you've logged for it in this workout will be removed too.", [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: go },
    ]);
  };

  const options = (exId: string, name: string, current: number, off: boolean) =>
    Alert.alert(
      name,
      `${current} ${current === 1 ? 'set' : 'sets'}`,
      [
        { text: 'One fewer set', onPress: () => setExerciseSets(sessionKey, exId, current - 1) },
        { text: 'One more set', onPress: () => setExerciseSets(sessionKey, exId, current + 1) },
        { text: off ? 'Turn back on' : 'Skip today', onPress: () => toggleExerciseSkipped(exId) },
        { text: 'Cancel', style: 'cancel' },
      ],
      { cancelable: true },
    );

  return (
    <Sheet visible={visible} onClose={onClose} title="Arrange exercises" zIndex={60}>
      <Text style={styles.hint}>Hold the grip and drag to reorder. Tap an exercise to change its sets or skip it today.</Text>
      {session.exercises.length > 0 && (
        <View style={styles.list}>
          <ReorderList
            items={items}
            rowHeight={ROW_H}
            onReorder={(ids) => reorderExercises(sessionKey, ids)}
            renderItem={(item, grip) => {
              const ex = session.exercises.find((e) => e.id === item.id);
              if (!ex) return null;
              const off = skippedExercises.includes(ex.id);
              const t = liftTarget(program.plan, sessionKey, ex.name);
              const index = session.exercises.indexOf(ex);
              return (
                <View style={[styles.exRow, index > 0 && styles.divider]}>
                  <Pressable style={styles.minus} onPress={() => remove(ex.id, ex.name)} accessibilityRole="button" accessibilityLabel={`Remove ${ex.name}`}>
                    <View style={styles.minusBar} />
                  </Pressable>
                  <Pressable style={{ flex: 1, gap: 2 }} onPress={() => options(ex.id, ex.name, ex.sets, off)} accessibilityHint="Change the sets or skip it today">
                    <Text style={[styles.exName, off && styles.off]} numberOfLines={1}>
                      {ex.name}
                    </Text>
                    <Text style={styles.exSub} numberOfLines={1}>
                      {off ? 'Off today · tap to turn on' : `${t ? `${ex.sets} × ${t.reps}` : `${ex.sets} ${ex.sets === 1 ? 'set' : 'sets'}`} · rest ${restTimer.duration} s`}
                    </Text>
                  </Pressable>
                  {grip}
                </View>
              );
            }}
          />
        </View>
      )}
      <Pressable
        style={styles.add}
        onPress={() => {
          onClose();
          openAddExercise(sessionKey);
        }}
        accessibilityRole="button"
      >
        <TrPlusIcon size={18} color={colors.text} />
        <Text style={styles.addText}>Add exercise</Text>
      </Pressable>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  hint: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.neutral500, marginTop: -6 },
  list: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 26, paddingHorizontal: 12, overflow: 'hidden' },
  exRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 6 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  minus: { width: 38, height: 38, borderRadius: 19, backgroundColor: CORAL, alignItems: 'center', justifyContent: 'center' },
  minusBar: { width: 14, height: 3, borderRadius: 2, backgroundColor: '#1a0a0a' },
  exName: { fontFamily: fonts.semiBold, fontSize: 19, color: colors.text },
  off: { color: colors.muted },
  exSub: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  add: { height: 56, borderRadius: 20, backgroundColor: colors.raised, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  addText: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
});
