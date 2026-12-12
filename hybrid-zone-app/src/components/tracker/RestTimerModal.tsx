import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { TrChevRightIcon, XIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { fmtClock } from '@/engine/trackerFormat';
import { useTrackerStore } from '@/store/trackerStore';

const PRESETS = [30, 60, 90, 120, 180];

// The rest timer card: pick how long to rest (−15 / +15 or a preset), whether it starts by
// itself after each set, and whether the time is for this exercise or all of them.
export function RestTimerModal({ visible, onClose, exerciseName }: { visible: boolean; onClose: () => void; exerciseName: string | null }) {
  const { restTimer, restByExercise, autoRest, setAutoRest, startRestWith } = useTrackerStore();
  const [secs, setSecs] = useState(60);
  const [forExercise, setForExercise] = useState(true);

  useEffect(() => {
    if (!visible) return;
    const own = exerciseName ? restByExercise[exerciseName.toLowerCase()] : undefined;
    setSecs(own ?? restTimer.duration);
    setForExercise(!!exerciseName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  if (!visible) return null;
  const bump = (d: number) => setSecs((v) => Math.max(15, Math.min(900, v + d)));

  return (
    <View style={styles.scrim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      <View style={styles.card}>
        <View style={styles.head}>
          <Text style={styles.title}>Rest timer</Text>
          <Pressable style={styles.close} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
            <XIcon size={14} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.dial}>
          <Pressable style={styles.step} onPress={() => bump(-15)} accessibilityRole="button" accessibilityLabel="15 seconds shorter">
            <Text style={styles.stepText}>−15</Text>
          </Pressable>
          <Text style={styles.time}>{fmtClock(secs)}</Text>
          <Pressable style={styles.step} onPress={() => bump(15)} accessibilityRole="button" accessibilityLabel="15 seconds longer">
            <Text style={styles.stepText}>+15</Text>
          </Pressable>
        </View>

        <View style={styles.presets}>
          {PRESETS.map((p) => (
            <Pressable key={p} style={[styles.preset, secs === p && styles.presetOn]} onPress={() => setSecs(p)} accessibilityRole="button">
              <Text style={[styles.presetText, secs === p && styles.presetTextOn]}>{fmtClock(p)}</Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.list}>
          <View style={styles.listRow}>
            <Text style={styles.listLabel}>Auto-start after each set</Text>
            <Switch value={autoRest} onValueChange={setAutoRest} trackColor={{ false: colors.neutral300, true: colors.green }} thumbColor="#ededef" ios_backgroundColor={colors.neutral300} />
          </View>
          <Pressable style={[styles.listRow, styles.listDivider]} onPress={() => exerciseName && setForExercise((v) => !v)} disabled={!exerciseName} accessibilityRole="button">
            <Text style={styles.listLabel}>Apply to</Text>
            <View style={styles.apply}>
              <Text style={styles.applyText}>{forExercise && exerciseName ? 'This exercise' : 'All exercises'}</Text>
              {!!exerciseName && <TrChevRightIcon size={15} color={colors.muted} />}
            </View>
          </Pressable>
        </View>

        <Pressable
          style={styles.start}
          onPress={() => {
            startRestWith(secs, forExercise ? exerciseName : null);
            onClose();
          }}
          accessibilityRole="button"
        >
          <Text style={styles.startText}>Start timer</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', paddingHorizontal: 20, zIndex: 80 },
  card: { backgroundColor: colors.card, borderRadius: 32, borderWidth: 1, borderColor: colors.line, padding: 22, gap: 18 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: fonts.semiBold, fontSize: 22, color: colors.text },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  dial: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: fonts.semiBold, fontSize: 19, color: colors.text },
  time: { fontFamily: fonts.bold, fontSize: 64, lineHeight: 70, letterSpacing: -2, color: colors.text, fontVariant: ['tabular-nums'] },
  presets: { flexDirection: 'row', gap: 8 },
  preset: { flex: 1, height: 44, borderRadius: 14, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  presetOn: { backgroundColor: colors.text },
  presetText: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.text },
  presetTextOn: { color: colors.onLight },
  list: { backgroundColor: colors.bg, borderRadius: 20 },
  listRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 58 },
  listDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  listLabel: { fontFamily: fonts.regular, fontSize: 17, color: colors.text },
  apply: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  applyText: { fontFamily: fonts.regular, fontSize: 17, color: colors.muted },
  start: { height: 58, borderRadius: 29, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  startText: { fontFamily: fonts.bold, fontSize: 18, color: colors.onLight },
});
