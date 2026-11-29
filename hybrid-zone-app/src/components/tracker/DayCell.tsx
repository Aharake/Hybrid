import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme/trackerTokens';

export const WORKOUT_COLOR = colors.green; // a day with a workout
export const RUN_COLOR = colors.running; // a day with a run

// A rounded square that fills its parent: solid green for a workout, solid blue for a
// run, split down the middle for a day with both.
export function DayCell({ workout, run, radius = 10 }: { workout: boolean; run: boolean; radius?: number }) {
  if (workout && run) {
    return (
      <View style={[styles.cell, styles.split, { borderRadius: radius }]}>
        <View style={{ flex: 1, backgroundColor: WORKOUT_COLOR }} />
        <View style={{ flex: 1, backgroundColor: RUN_COLOR }} />
      </View>
    );
  }
  return <View style={[styles.cell, { borderRadius: radius, backgroundColor: workout ? WORKOUT_COLOR : RUN_COLOR }]} />;
}

const styles = StyleSheet.create({
  cell: { width: '100%', height: '100%', overflow: 'hidden' },
  split: { flexDirection: 'row' },
});
