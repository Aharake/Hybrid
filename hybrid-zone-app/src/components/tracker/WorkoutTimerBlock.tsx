import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { TrCycleIcon } from '@/icons';
import { fmtClock } from '@/engine/trackerFormat';
import { useTrackerStore } from '@/store/trackerStore';

const PRESETS: [string, number][] = [
  ['1m', 60],
  ['1.5m', 90],
  ['3m', 180],
];

// Matches Tracker (new).html's .wo-timer-block — the live workout elapsed timer +
// its independent rest timer (presets/custom/start/pause/resume/finish). The
// per-second ticking lives in WorkoutClock (mounted above the whole tracker) so it
// keeps running while the workout is minimised.
export function WorkoutTimerBlock() {
  const { workout, restTimer, selectRestPreset, openCustomRest, adjustRestTimer, startRestTimer, pauseRestTimer, resumeRestTimer, finishRestTimer } = useTrackerStore();

  return (
    <View style={styles.block}>
      <View style={styles.top}>
        <View style={styles.stat}>
          <View style={styles.statTop}>
            <TrCycleIcon size={15} color={colors.neutral500} />
            <Text style={styles.statTopText}>{restTimer.cycles}</Text>
          </View>
          <Text style={styles.statLbl}>Rests</Text>
        </View>
        <View style={[styles.stat, styles.statRight]}>
          <Text style={styles.statTopText}>{fmtClock(workout.seconds)}</Text>
          <Text style={styles.statLbl}>Elapsed</Text>
        </View>
      </View>

      <Text style={styles.restDisplay}>{fmtClock(restTimer.remaining)}</Text>

      <View style={styles.presetRow}>
        {PRESETS.map(([label, secs]) => {
          const selected = !restTimer.customOpen && restTimer.duration === secs;
          return (
            <Pressable key={label} style={[styles.presetBtn, selected && styles.presetBtnSelected]} onPress={() => selectRestPreset(secs)}>
              <Text style={styles.presetBtnText}>{label}</Text>
            </Pressable>
          );
        })}
        <Pressable style={[styles.presetBtn, restTimer.customOpen && styles.presetBtnSelected]} onPress={openCustomRest}>
          <Text style={styles.presetBtnText}>Custom</Text>
        </Pressable>
      </View>

      {restTimer.customOpen && (
        <View style={styles.customStepper}>
          <Pressable style={styles.adjBtn} onPress={() => adjustRestTimer(-15)}>
            <Text style={styles.adjText}>–</Text>
          </Pressable>
          <Text style={styles.customVal}>{fmtClock(restTimer.duration)}</Text>
          <Pressable style={styles.adjBtn} onPress={() => adjustRestTimer(15)}>
            <Text style={styles.adjText}>+</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.controls}>
        {restTimer.status === 'idle' && (
          <Pressable style={[styles.restBtn, styles.restBtnFull, { backgroundColor: colors.text }]} onPress={startRestTimer}>
            <Text style={[styles.restBtnText, { color: colors.bg }]}>Start</Text>
          </Pressable>
        )}
        {restTimer.status === 'running' && (
          <>
            <Pressable style={[styles.restBtn, { backgroundColor: colors.text }]} onPress={pauseRestTimer}>
              <Text style={[styles.restBtnText, { color: colors.bg }]}>Pause</Text>
            </Pressable>
            <Pressable style={[styles.restBtn, { backgroundColor: colors.strength }]} onPress={finishRestTimer}>
              <Text style={[styles.restBtnText, { color: '#fff' }]}>Finish</Text>
            </Pressable>
          </>
        )}
        {restTimer.status === 'paused' && (
          <>
            <Pressable style={[styles.restBtn, { backgroundColor: colors.text }]} onPress={resumeRestTimer}>
              <Text style={[styles.restBtnText, { color: colors.bg }]}>Resume</Text>
            </Pressable>
            <Pressable style={[styles.restBtn, { backgroundColor: colors.strength }]} onPress={finishRestTimer}>
              <Text style={[styles.restBtnText, { color: '#fff' }]}>Finish</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, marginBottom: 14 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  stat: { gap: 2 },
  statRight: { alignItems: 'flex-end' },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statTopText: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  statLbl: { fontSize: 11, fontFamily: fonts.semiBold, color: colors.neutral500 },
  restDisplay: { textAlign: 'center', fontFamily: fonts.extraBold, fontSize: 36, letterSpacing: -0.5, color: colors.text, marginVertical: 8 },
  presetRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 12 },
  presetBtn: { paddingVertical: 8, paddingHorizontal: 13, borderRadius: 999 },
  presetBtnSelected: { backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.divider },
  presetBtnText: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  customStepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: -4, marginBottom: 12 },
  adjBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  adjText: { fontSize: 15, color: colors.text },
  customVal: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.neutral500, minWidth: 60, textAlign: 'center' },
  controls: { flexDirection: 'row', gap: 8 },
  restBtn: { flex: 1, alignItems: 'center', borderRadius: 999, paddingVertical: 10 },
  restBtnFull: { flex: 1 },
  restBtnText: { fontFamily: fonts.semiBold, fontSize: 13.5 },
});
