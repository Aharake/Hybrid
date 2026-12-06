import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { card } from '@/components/tracker/v2';
import { TrChevLeftIcon } from '@/icons';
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

// Pick a past workout and do it again: same exercises, in the same order.
export function RepeatWorkoutScreen() {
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
    navigation.replace('SessionOverview');
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.top}>
        <Pressable style={styles.round} onPress={() => navigation.goBack()} accessibilityLabel="Back">
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Repeat a workout</Text>
        <View style={{ width: 40 }} />
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
        <TextInput style={styles.search} value={q} onChangeText={setQ} placeholder="Search past workouts" placeholderTextColor={colors.subtle} autoCorrect={false} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {list.length === 0 && <Text style={styles.empty}>{workoutLogs.length ? 'No workouts match that search.' : 'Workouts you finish show up here to repeat.'}</Text>}
        {list.map((l) => {
          const exCount = new Set(l.sets.map((s) => s.exerciseName)).size;
          const kg = l.sets.reduce((n, s) => n + s.weight * s.reps, 0);
          return (
            <View key={l.id} style={[card, styles.row]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {l.sessionKey}
                </Text>
                <Text style={styles.sub}>
                  {whenLabel(l.date)} · {exCount} exercises{kg > 0 ? ` · ${Math.round(kg).toLocaleString('en-GB')} kg` : ''}
                </Text>
              </View>
              <Pressable style={styles.btn} onPress={() => repeat(l)} accessibilityRole="button" accessibilityLabel={`Repeat ${l.sessionKey}`}>
                <Text style={styles.btnText}>Repeat</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  search: { height: 46, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  scroll: { padding: 16, gap: 10, paddingBottom: 40 },
  empty: { fontFamily: fonts.regular, fontSize: 13, color: colors.subtle },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18 },
  name: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 2 },
  btn: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: colors.text, justifyContent: 'center' },
  btnText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.onLight },
});
