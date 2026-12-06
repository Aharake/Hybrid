import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Sheet } from './Sheet';
import { ArrangeMetricList } from './ArrangeMetricList';
import { colors, fonts } from '@/theme/trackerTokens';
import { useTrackerStore, type SessionKey } from '@/store/trackerStore';

// The week's sessions: drag to change their order (they swap days), switch one
// off to skip it without deleting it.
export function ArrangeWeekSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { sessions, reorderSessions, toggleSessionPaused } = useTrackerStore();
  const keys = Object.keys(sessions) as SessionKey[];
  const items = keys.map((k) => ({
    id: k,
    label: k,
    value: sessions[k].paused ? 'Off' : sessions[k].day,
    on: !sessions[k].paused,
  }));
  return (
    <Sheet visible={visible} onClose={onClose} title="Arrange your week" zIndex={60}>
      <Text style={styles.hint}>Hold the handle and drag to change the order — sessions swap days. Switch one off to skip it without deleting it.</Text>
      <ArrangeMetricList items={items} onReorder={reorderSessions} onToggle={toggleSessionPaused} />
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
