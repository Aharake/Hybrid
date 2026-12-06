import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Sheet } from './Sheet';
import { ArrangeMetricList } from './ArrangeMetricList';
import { colors, fonts } from '@/theme/trackerTokens';
import { useTrackerStore, type SessionKey } from '@/store/trackerStore';
import { DAY_FULL_MAP, DAY_LABELS, FULL_TO_DAY_LABEL, type DayLabel } from '@/engine/calendar';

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
      <Text style={styles.hint}>Hold the handle and drag to change the order — workouts and runs swap days. Switch one off to skip it without deleting it.</Text>
      <ArrangeMetricList items={items} onReorder={reorderWeek} onToggle={toggle} />
    </Sheet>
  );
}

// One workout's exercises: drag to reorder (saved to the program), switch one
// off for today only — it comes back next time.
export function ArrangeExercisesSheet({ sessionKey, visible, onClose }: { sessionKey: SessionKey; visible: boolean; onClose: () => void }) {
  const { sessions, skippedExercises, reorderExercises, toggleExerciseSkipped } = useTrackerStore();
  const session = sessions[sessionKey];
  if (!session) return null;
  const items = session.exercises.map((ex) => {
    const off = skippedExercises.includes(ex.id);
    return { id: ex.id, label: ex.name, value: off ? 'Off today' : `${ex.sets} sets`, on: !off };
  });
  return (
    <Sheet visible={visible} onClose={onClose} title="Arrange exercises" zIndex={60}>
      <Text style={styles.hint}>Hold the handle and drag to change the order. Switch an exercise off to skip it today — it stays in your program.</Text>
      <ArrangeMetricList items={items} onReorder={(ids) => reorderExercises(sessionKey, ids)} onToggle={toggleExerciseSkipped} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  hint: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.neutral500, marginTop: -6 },
});
