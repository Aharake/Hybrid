import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Sheet } from './Sheet';
import { NavWorkoutIcon, SearchGlassIcon, TrSwapIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useTrackerStore } from '@/store/trackerStore';
import { groupOfExercise } from '@/engine/exerciseLibrary';
import type { WorkoutLogRecord } from '@/engine/records';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

function whenLabel(t: number): string {
  const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

// Lift → Repeat workout: pick a past workout and do it again, same exercises in the same order.
export function RepeatWorkoutSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { workoutLogs, sessions, workout, setActiveSessionKey, startWorkout, createCustomSession } = useTrackerStore();
  const [q, setQ] = useState('');

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return [...workoutLogs]
      .filter((l) => l.sets.length > 0)
      .sort((a, b) => b.date - a.date)
      .filter((l) => !query || l.sessionKey.toLowerCase().includes(query) || l.sets.some((s) => s.exerciseName.toLowerCase().includes(query)))
      .slice(0, 50);
  }, [workoutLogs, q]);

  const repeat = (log: WorkoutLogRecord) => {
    if (workout.active) {
      Alert.alert('A workout is in progress', 'Finish or discard it first.');
      return;
    }
    const names = [...new Set(log.sets.map((s) => s.exerciseName))];
    const existing = sessions[log.sessionKey];
    const sameExercises = existing && existing.exercises.map((e) => e.name.toLowerCase()).join('|') === names.map((n) => n.toLowerCase()).join('|');
    const key = sameExercises ? log.sessionKey : createCustomSession(log.sessionKey, names.map((name) => ({ name, group: groupOfExercise(name) ?? 'Custom' })));
    setActiveSessionKey(key);
    startWorkout();
    setQ('');
    onClose();
    navigation.navigate('SessionOverview');
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Repeat a workout" tall zIndex={60}>
      <View style={styles.search}>
        <SearchGlassIcon size={17} color={colors.muted} />
        <TextInput style={styles.input} value={q} onChangeText={setQ} placeholder="Search past workouts" placeholderTextColor={colors.subtle} autoCorrect={false} />
      </View>
      {list.length === 0 && <Text style={styles.empty}>{workoutLogs.length ? 'No workouts match that search.' : 'Workouts you finish show up here to repeat.'}</Text>}
      <View>
        {list.map((l, i) => {
          const exCount = new Set(l.sets.map((s) => s.exerciseName)).size;
          const kg = l.sets.reduce((n, s) => n + s.weight * s.reps, 0);
          return (
            <View key={l.id} style={[styles.row, i > 0 && styles.divider]}>
              <View style={styles.ico}>
                <NavWorkoutIcon size={20} color={colors.strength} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {l.sessionKey}
                </Text>
                <Text style={styles.sub} numberOfLines={1}>
                  {whenLabel(l.date)} · {exCount} exercises{kg > 0 ? ` · ${Math.round(kg).toLocaleString('en-GB')} kg` : ''}
                </Text>
              </View>
              <Pressable style={styles.btn} onPress={() => repeat(l)} accessibilityRole="button" accessibilityLabel={`Repeat ${l.sessionKey}`}>
                <TrSwapIcon size={14} color={colors.text} />
                <Text style={styles.btnText}>Repeat</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, borderRadius: 23, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text, padding: 0 },
  empty: { fontFamily: fonts.regular, fontSize: 13, color: colors.subtle },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  ico: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.strengthTint, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.muted },
  btn: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.raised, flexDirection: 'row', alignItems: 'center', gap: 6 },
  btnText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
});
