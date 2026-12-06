import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Sheet } from './Sheet';
import { PrimaryButton } from './v2';
import { NavRunIcon, TrCheckIcon, TrSlidersIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { DAY_LABELS, type DayLabel } from '@/engine/calendar';
import { DEFAULT_RUN_DAYS, RUN_PROGRAMS, runConfig, runWeekPlan, type RunProgramMeta } from '@/engine/runPrograms';
import { useRunProgramStore } from '@/store/runProgramStore';
import { useTrackerStore } from '@/store/trackerStore';

const BLUE = colors.running;
const GOALS: { label: string; km: number; weeks: number }[] = [
  { label: '5K', km: 5, weeks: 8 },
  { label: '10K', km: 10, weeks: 10 },
  { label: 'Half', km: 21.1, weeks: 12 },
  { label: 'Marathon', km: 42.2, weeks: 16 },
];

// Run → Change: pick a run program. The weekly runs update straight away.
export function ChooseRunProgramSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { meta, setMeta } = useRunProgramStore();
  const { applyRunPlans, workout } = useTrackerStore();
  const [picked, setPicked] = useState<string | null>(null);
  const [goal, setGoal] = useState(1); // Custom: index into GOALS
  const [weeks, setWeeks] = useState(GOALS[1].weeks);
  const [days, setDays] = useState<DayLabel[]>(DEFAULT_RUN_DAYS);
  const current = meta?.id ?? null;
  const sel = picked ?? current;
  const selDef = RUN_PROGRAMS.find((p) => p.id === sel) ?? null;

  const pickGoal = (i: number) => {
    setGoal(i);
    setWeeks(GOALS[i].weeks);
  };
  const toggleDay = (d: DayLabel) => setDays((cur) => (cur.includes(d) ? (cur.length > 2 ? cur.filter((x) => x !== d) : cur) : cur.length < 5 ? [...cur, d] : cur));

  const confirm = () => {
    if (!selDef || (selDef.id === current && selDef.id !== 'custom')) {
      onClose();
      return;
    }
    if (workout.active) {
      Alert.alert('Finish your workout first', 'You can change program once the workout in progress is saved or discarded.');
      return;
    }
    const next: RunProgramMeta = { id: selDef.id, startedAt: Date.now(), builtWeek: 1 };
    if (selDef.id === 'custom') {
      next.goalKm = GOALS[goal].km;
      next.weeks = weeks;
      next.days = [...days].sort((a, b) => DAY_LABELS.indexOf(a) - DAY_LABELS.indexOf(b));
    }
    const cfg = runConfig(next);
    if (!cfg) return;
    Alert.alert(`Switch to ${selDef.name}?`, 'Your weekly runs are replaced with this program, starting at week 1. Your lifts and your run history are kept.\n\nThese are general plans for healthy adults, not medical advice.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Switch',
        onPress: () => {
          applyRunPlans(runWeekPlan(cfg, 1).runs);
          setMeta(next);
          setPicked(null);
          onClose();
        },
      },
    ]);
  };

  const label = !selDef ? 'Choose a program' : selDef.id === current && selDef.id !== 'custom' ? `Keep ${selDef.name}` : selDef.id === 'custom' ? 'Start my custom plan' : `Switch to ${selDef.name}`;

  return (
    <Sheet visible={visible} onClose={onClose} title="Choose your run program" tall zIndex={60} footer={<PrimaryButton label={label} onPress={confirm} disabled={!selDef} />}>
      <Text style={styles.lead}>3 runs a week, plus an optional 4th. Your plan updates instantly.</Text>
      {RUN_PROGRAMS.map((p) => {
        const on = sel === p.id;
        const custom = p.id === 'custom';
        return (
          <View key={p.id} style={{ gap: 8 }}>
            <Pressable
              onPress={() => setPicked(p.id)}
              style={[styles.card, custom ? styles.cardCustom : null, on && { borderColor: BLUE, borderStyle: 'solid' }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
            >
              {!custom && (
                <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
                  <Defs>
                    <RadialGradient id={`rg-${p.id}`} cx="100%" cy="0%" r="75%">
                      <Stop offset="0" stopColor={BLUE} stopOpacity={0.2} />
                      <Stop offset="1" stopColor={BLUE} stopOpacity={0} />
                    </RadialGradient>
                  </Defs>
                  <Rect x="0" y="0" width="100%" height="100%" fill={`url(#rg-${p.id})`} />
                </Svg>
              )}
              <View style={[styles.icon, { backgroundColor: custom ? colors.raised : `${BLUE}29` }]}>
                {custom ? <TrSlidersIcon size={18} color={colors.text} /> : <NavRunIcon size={20} color={BLUE} />}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.name}>{p.name}</Text>
                <Text style={custom ? styles.blurb : styles.tag}>{custom ? p.blurb : p.tag}</Text>
                {!custom && <Text style={styles.blurb}>{p.blurb}</Text>}
              </View>
              {!custom && (
                <View style={[styles.radio, on && { borderColor: BLUE, backgroundColor: BLUE }]}>{on && <TrCheckIcon size={12} color={colors.onLight} />}</View>
              )}
            </Pressable>
            {custom && on && (
              <View style={styles.setup}>
                <Text style={styles.setupLabel}>Distance</Text>
                <View style={styles.chips}>
                  {GOALS.map((g, i) => (
                    <Pressable key={g.label} style={[styles.chip, goal === i && styles.chipOn]} onPress={() => pickGoal(i)}>
                      <Text style={[styles.chipText, goal === i && styles.chipTextOn]}>{g.label}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.setupLabel}>Weeks until race day</Text>
                <View style={styles.stepper}>
                  <Pressable style={styles.stepBtn} onPress={() => setWeeks((w) => Math.max(4, w - 1))} hitSlop={6}>
                    <Text style={styles.stepText}>−</Text>
                  </Pressable>
                  <Text style={styles.stepVal}>{weeks} weeks</Text>
                  <Pressable style={styles.stepBtn} onPress={() => setWeeks((w) => Math.min(24, w + 1))} hitSlop={6}>
                    <Text style={styles.stepText}>+</Text>
                  </Pressable>
                </View>
                <Text style={styles.setupLabel}>Run days (the last one is your long run)</Text>
                <View style={styles.chips}>
                  {DAY_LABELS.map((d) => (
                    <Pressable key={d} style={[styles.chip, days.includes(d) && styles.chipOn]} onPress={() => toggleDay(d)}>
                      <Text style={[styles.chipText, days.includes(d) && styles.chipTextOn]}>{d}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </View>
        );
      })}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  lead: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.muted, marginTop: -8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  cardCustom: { backgroundColor: 'transparent', borderStyle: 'dashed', borderColor: colors.neutral400 },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  tag: { fontFamily: fonts.regular, fontSize: 12, color: '#C7C7CC' },
  blurb: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.neutral400, alignItems: 'center', justifyContent: 'center' },
  setup: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 14, gap: 10 },
  setupLabel: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, height: 34, borderRadius: 17, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: BLUE },
  chipText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  chipTextOn: { color: '#fff' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stepBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontFamily: fonts.semiBold, fontSize: 20, color: colors.text },
  stepVal: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.text, minWidth: 90, textAlign: 'center' },
});
