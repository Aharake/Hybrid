import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, fonts } from '@/theme/trackerTokens';
import { TrChevRightIcon } from '@/icons';
import { fmtClock } from '@/engine/trackerFormat';
import { useTrackerStore } from '@/store/trackerStore';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

// A workout that's been minimised: a slim bar above the tab bar with the
// workout's name, how long it's been going and the rest countdown if one is
// running. Tapping it opens the workout again exactly where it was.
export function ActiveWorkoutBar() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const active = useTrackerStore((s) => s.workout.active);
  const seconds = useTrackerStore((s) => s.workout.seconds);
  const name = useTrackerStore((s) => s.activeSessionKey);
  const restRunning = useTrackerStore((s) => s.restTimer.status === 'running');
  const restRemaining = useTrackerStore((s) => s.restTimer.remaining);
  if (!active) return null;

  return (
    <Pressable style={styles.bar} onPress={() => navigation.navigate('SessionOverview')} accessibilityRole="button" accessibilityLabel={`Return to your ${name} workout`}>
      <View style={styles.dot} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {name || 'Workout'}
        </Text>
        <Text style={styles.sub}>{restRunning ? `Rest ${fmtClock(restRemaining)}` : 'Workout in progress'}</Text>
      </View>
      <Text style={styles.time}>{fmtClock(seconds)}</Text>
      <TrChevRightIcon size={14} color={colors.neutral500} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 20, paddingVertical: 10, paddingHorizontal: 16, marginBottom: 8 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.green },
  name: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.neutral500, marginTop: 1 },
  time: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
});
