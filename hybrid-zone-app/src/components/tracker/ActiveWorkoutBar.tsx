import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, fonts } from '@/theme/trackerTokens';
import { fmtClock } from '@/engine/trackerFormat';
import { useTrackerStore } from '@/store/trackerStore';
import { setProgress } from '@/engine/setProgress';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

// A workout that's been minimised (or was left running when the app was closed): a bar
// above the tab bar with its name, clock and which set you're on.
export function ActiveWorkoutBar() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const active = useTrackerStore((s) => s.workout.active);
  const seconds = useTrackerStore((s) => s.workout.seconds);
  const name = useTrackerStore((s) => s.activeSessionKey);
  const session = useTrackerStore((s) => s.sessions[s.activeSessionKey]);
  const sets = useTrackerStore((s) => s.sets);
  const skipped = useTrackerStore((s) => s.skippedExercises);
  const restRunning = useTrackerStore((s) => s.restTimer.status === 'running');
  const restRemaining = useTrackerStore((s) => s.restTimer.remaining);
  if (!active) return null;

  const { done, total } = setProgress(session, sets, skipped);
  const where = restRunning ? `rest ${fmtClock(restRemaining)}` : total ? (done >= total ? `all ${total} sets done` : `set ${done + 1} of ${total}`) : 'no sets yet';
  const open = () => navigation.navigate('SessionOverview');

  return (
    <Pressable style={styles.bar} onPress={open} accessibilityRole="button" accessibilityLabel={`Return to your ${name} workout`}>
      <View style={styles.ring}>
        <View style={styles.dot} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {name || 'Workout'}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          <Text style={styles.time}>{fmtClock(seconds)}</Text> · {where}
        </Text>
      </View>
      <View style={styles.resume}>
        <Text style={styles.resumeText}>Resume</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 60, backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.line, borderRadius: 20, paddingLeft: 12, paddingRight: 8, marginBottom: 8 },
  ring: { width: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(34,197,94,0.22)', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.green },
  name: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 1 },
  time: { fontFamily: fonts.semiBold, color: colors.text, fontVariant: ['tabular-nums'] },
  resume: { height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  resumeText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.onLight },
});
