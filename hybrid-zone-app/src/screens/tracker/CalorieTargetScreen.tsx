import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Overline, PrimaryButton, card } from '@/components/tracker/v2';
import { TrChevLeftIcon, TrCheckIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useFoodStore } from '@/store/foodStore';
import { useTrackerStore, activeSessions, activeRuns } from '@/store/trackerStore';
import { ACTIVITY_LEVELS, GOALS, PROTEIN_PER_KG, activityForSessions, buildTarget, estimateTarget, macroSplit, type BodyDetails, type Sex } from '@/engine/nutrition';
import type { NutritionGoal } from '@/api/preferences';

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

// Daily calorie target: a summary of how it's worked out, then three short steps —
// body details (filled in from onboarding / the account), goal, and the estimate.
export function CalorieTargetScreen() {
  const navigation = useNavigation();
  const { target, body, bodyLoaded, ensure, saveTarget, saveBody } = useFoodStore();
  const { sessions, runSessions: allRuns } = useTrackerStore();
  const runSessions = activeRuns(allRuns);
  useEffect(() => {
    ensure().catch(() => {});
  }, [ensure]);

  const sessionsPerWeek = Object.keys(activeSessions(sessions)).length + Object.keys(runSessions).length;
  const [step, setStep] = useState<0 | 1 | 2 | 3>(target ? 0 : 1);
  const [b, setB] = useState<BodyDetails>(body ?? { weightKg: 70, heightCm: 170, age: 25, sex: null });
  const [activity, setActivity] = useState<number>(target?.activity ?? activityForSessions(sessionsPerWeek));
  const [goal, setGoal] = useState<NutritionGoal>(target?.goal ?? 'maintain');
  const [kcal, setKcal] = useState<number | null>(null);

  // The basics were saved at sign-up — don't ask for them again, go straight to the goal.
  const skippedBody = useRef(false);
  useEffect(() => {
    if (skippedBody.current || target || !body) return;
    skippedBody.current = true;
    setStep((s) => (s === 1 ? 2 : s));
  }, [body, target]);

  // Once the account's saved details arrive, use them.
  useEffect(() => {
    if (body) setB(body);
  }, [body]);

  const est = useMemo(() => estimateTarget(b, activity, goal), [b, activity, goal]);
  const finalKcal = kcal ?? est.kcal;
  const split = macroSplit(finalKcal, b.weightKg);
  const activityLevel = ACTIVITY_LEVELS.reduce((best, l) => (Math.abs(l.factor - activity) < Math.abs(best.factor - activity) ? l : best), ACTIVITY_LEVELS[0]);

  const back = () => {
    if (step === 0 || (step === 1 && !target)) navigation.goBack();
    else setStep((s) => (s === 1 ? 0 : ((s - 1) as 1 | 2)));
  };
  const save = () => {
    saveBody(b);
    saveTarget({ ...buildTarget(b, activity, goal, finalKcal), waterMl: target?.waterMl });
    navigation.goBack();
  };

  const shown = target && step === 0 ? target : null;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable style={styles.back} onPress={back} accessibilityLabel="Back">
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>{step === 0 ? 'Calorie target' : `${step}/3`}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {step === 0 && shown && (
          <>
            <View style={[card, styles.hero]}>
              <Overline>Your daily target</Overline>
              <Text style={styles.heroNum}>{fmt(shown.kcal)}</Text>
              <Text style={styles.heroSub}>kcal a day · {GOALS.find((g) => g.id === shown.goal)?.label}</Text>
              <View style={styles.chips}>
                <Chip v={`${b.weightKg} kg`} l="Weight" />
                <Chip v={`${b.heightCm} cm`} l="Height" />
                <Chip v={`${b.age}`} l="Age" />
                <Chip v={activityLevel.label} l={activityLevel.sub} />
              </View>
            </View>
            <Overline style={{ marginTop: 8 }}>How it's calculated</Overline>
            <View style={[card, { padding: 4 }]}>
              <CalcRow t="Base metabolism" s="Calories your body burns at rest" v={fmt(est.bmr)} />
              <CalcRow t="Daily activity" s="Movement and your training week" v={`+${fmt(est.activityKcal)}`} />
              <CalcRow t={`Goal: ${GOALS.find((g) => g.id === shown.goal)?.label}`} s={GOALS.find((g) => g.id === shown.goal)?.sub ?? ''} v={`${est.offset >= 0 ? '+' : '−'}${fmt(Math.abs(est.offset))}`} />
              <CalcRow t="Daily target" s={shown.custom ? 'Adjusted by you' : 'Hyvo estimate'} v={`${fmt(shown.kcal)} kcal`} strong last />
            </View>
            <Text style={styles.note}>
              Base metabolism uses the Mifflin-St Jeor formula from your weight, height, age{b.sex ? ' and sex' : ''}. It's an estimate — adjust it if your weight isn't moving the way you want.
            </Text>
          </>
        )}

        {step === 1 && (
          <>
            <Text style={styles.h1}>Anything changed?</Text>
            <Text style={styles.lead}>{body ? 'We filled this in from your account. Update anything that’s different.' : bodyLoaded ? 'Tell us a few basics to estimate your calories.' : 'Loading your details…'}</Text>
            <Stepper label="Weight" value={b.weightKg} unit="kg" step={0.5} min={30} max={250} onChange={(v) => setB({ ...b, weightKg: v })} />
            <Stepper label="Height" value={b.heightCm} unit="cm" step={1} min={120} max={230} onChange={(v) => setB({ ...b, heightCm: v })} />
            <Stepper label="Age" value={b.age} unit="years" step={1} min={13} max={95} onChange={(v) => setB({ ...b, age: v })} />
            <View style={[card, styles.field]}>
              <Text style={styles.fieldLabel}>Sex</Text>
              {body?.sex ? <Text style={styles.fieldHint}>Saved on your account</Text> : <Text style={styles.fieldHint}>Used in the base metabolism formula</Text>}
              <View style={styles.optRow}>
                {(['male', 'female'] as Sex[]).map((sx) => (
                  <Pressable key={sx} style={[styles.opt, b.sex === sx && styles.optOn]} onPress={() => setB({ ...b, sex: sx })}>
                    <Text style={[styles.optText, b.sex === sx && styles.optTextOn]}>{sx === 'male' ? 'Male' : 'Female'}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={[card, styles.field]}>
              <Text style={styles.fieldLabel}>Activity</Text>
              <Text style={styles.fieldHint}>Based on your Hyvo training: {sessionsPerWeek} sessions a week</Text>
              <View style={{ gap: 8, marginTop: 6 }}>
                {ACTIVITY_LEVELS.map((l) => {
                  const on = activityLevel.id === l.id;
                  return (
                    <Pressable key={l.id} style={[styles.choice, on && styles.choiceOn]} onPress={() => setActivity(l.factor)}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.choiceTitle}>{l.label}</Text>
                        <Text style={styles.choiceSub}>{l.sub}</Text>
                      </View>
                      {on && <TrCheckIcon size={16} color={colors.text} />}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <Text style={styles.h1}>What's your goal?</Text>
            <Text style={styles.lead}>This sets your surplus or deficit on top of what you burn.</Text>
            {GOALS.map((g) => {
              const on = goal === g.id;
              const k = estimateTarget(b, activity, g.id).kcal;
              return (
                <Pressable
                  key={g.id}
                  style={[card, styles.goal, on && styles.goalOn]}
                  onPress={() => {
                    setGoal(g.id);
                    setKcal(null);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.choiceTitle}>{g.label}</Text>
                    <Text style={styles.choiceSub}>{g.sub}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.goalKcal}>{fmt(k)}</Text>
                    <Text style={styles.choiceSub}>{g.offset === 0 ? '±0' : g.offset > 0 ? `+${g.offset}` : `−${-g.offset}`} kcal</Text>
                  </View>
                </Pressable>
              );
            })}
          </>
        )}

        {step === 3 && (
          <>
            <Text style={styles.h1}>Your daily target</Text>
            <Text style={styles.lead}>Here's our estimate. Use − and + if you want to fine-tune it.</Text>
            <View style={[card, styles.hero, { alignItems: 'center' }]}>
              <Overline>Hyvo estimate</Overline>
              <View style={styles.kcalRow}>
                <HoldButton label="−" accessibilityLabel="50 kcal less" onStep={(m) => setKcal((k) => Math.max(1200, (k ?? est.kcal) - 50 * m))} />
                <View style={{ alignItems: 'center' }}>
                  <Text style={styles.heroNum}>{fmt(finalKcal)}</Text>
                  <Text style={styles.heroSub}>kcal a day</Text>
                </View>
                <HoldButton label="+" accessibilityLabel="50 kcal more" onStep={(m) => setKcal((k) => Math.min(6000, (k ?? est.kcal) + 50 * m))} />
              </View>
              <Text style={styles.choiceSub}>
                Steps of 50 kcal{kcal !== null && kcal !== est.kcal ? ' · ' : ''}
                {kcal !== null && kcal !== est.kcal && (
                  <Text style={{ color: colors.text }} onPress={() => setKcal(null)}>
                    Reset to estimate
                  </Text>
                )}
              </Text>
            </View>
            <Overline style={{ marginTop: 8 }}>Macro split</Overline>
            <View style={[card, { padding: 4 }]}>
              <CalcRow t="Protein" s={`${PROTEIN_PER_KG} g per kg to support your lifting`} v={`${split.protein} g`} color={colors.protein} />
              <CalcRow t="Carbs" s="The rest of your energy" v={`${split.carbs} g`} color={colors.carbs} />
              <CalcRow t="Fat" s="About 28% of calories" v={`${split.fat} g`} color={colors.fat} last />
            </View>
            <Text style={styles.note}>You can change this anytime from the Food tab.</Text>
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {step === 0 && <PrimaryButton label="Update my target" onPress={() => setStep(1)} />}
        {step === 1 && <PrimaryButton label="Continue" onPress={() => setStep(2)} disabled={!bodyLoaded} />}
        {step === 2 && <PrimaryButton label="Continue" onPress={() => setStep(3)} />}
        {step === 3 && <PrimaryButton label="Save target" onPress={save} />}
      </View>
    </SafeAreaView>
  );
}

function Chip({ v, l }: { v: string; l: string }) {
  return (
    <View style={styles.chip}>
      <Text style={styles.chipV}>{v}</Text>
      <Text style={styles.chipL} numberOfLines={1}>
        {l}
      </Text>
    </View>
  );
}

function CalcRow({ t, s, v, strong, last, color }: { t: string; s: string; v: string; strong?: boolean; last?: boolean; color?: string }) {
  return (
    <View style={[styles.calcRow, !last && styles.calcDivider]}>
      {color && <View style={[styles.calcDot, { backgroundColor: color }]} />}
      <View style={{ flex: 1 }}>
        <Text style={styles.choiceTitle}>{t}</Text>
        {!!s && <Text style={styles.choiceSub}>{s}</Text>}
      </View>
      <Text style={[styles.calcVal, strong && { fontFamily: fonts.bold }]}>{v}</Text>
    </View>
  );
}

// A round button that keeps going while it is held, and speeds up the longer it is held.
function HoldButton({ label, onStep, accessibilityLabel }: { label: string; onStep: (mult: number) => void; accessibilityLabel: string }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  const start = () => {
    stop();
    onStep(1);
    const startedAt = Date.now();
    const tick = () => {
      const held = Date.now() - startedAt;
      onStep(held > 2500 ? 10 : held > 1200 ? 5 : 1);
      timer.current = setTimeout(tick, 90);
    };
    timer.current = setTimeout(tick, 420);
  };
  return (
    <Pressable style={styles.kBtn} onPressIn={start} onPressOut={stop} accessibilityLabel={accessibilityLabel}>
      <Text style={styles.kBtnText}>{label}</Text>
    </Pressable>
  );
}

// Tap the number to type it, or press and hold − / + to run through the values.
function Stepper({ label, value, unit, step, min, max, onChange }: { label: string; value: number; unit: string; step: number; min: number; max: number; onChange: (v: number) => void }) {
  const clamp = (v: number) => Math.max(min, Math.min(max, Number.isInteger(step) ? Math.round(v) : Math.round(v * 10) / 10));
  const latest = useRef(value);
  latest.current = value;
  const [text, setText] = useState<string | null>(null);
  const bump = (dir: 1 | -1) => (mult: number) => {
    latest.current = clamp(latest.current + dir * step * mult);
    onChange(latest.current);
  };
  const commit = () => {
    const n = parseFloat((text ?? '').replace(',', '.'));
    if (Number.isFinite(n)) onChange(clamp(n));
    setText(null);
  };
  return (
    <View style={[card, styles.field, styles.stepRow]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.fieldLabel}>{label}</Text>
        <View style={styles.stepValRow}>
          <TextInput
            style={styles.stepInput}
            value={text ?? String(value)}
            onFocus={() => setText(String(value))}
            onChangeText={setText}
            onBlur={commit}
            onSubmitEditing={commit}
            keyboardType="decimal-pad"
            returnKeyType="done"
            selectTextOnFocus
            maxLength={5}
            accessibilityLabel={`${label} in ${unit}`}
          />
          <Text style={styles.stepUnit}> {unit}</Text>
        </View>
      </View>
      <HoldButton label="−" onStep={bump(-1)} accessibilityLabel={`${label} down`} />
      <HoldButton label="+" onStep={bump(1)} accessibilityLabel={`${label} up`} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  h1: { fontFamily: fonts.bold, fontSize: 28, letterSpacing: -0.8, color: colors.text },
  lead: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.muted, marginBottom: 6 },
  hero: { padding: 18, gap: 6, borderRadius: 24 },
  heroNum: { fontFamily: fonts.bold, fontSize: 48, letterSpacing: -1.5, color: colors.text },
  heroSub: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted, marginTop: -4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { backgroundColor: colors.raised, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, minWidth: '22%' },
  chipV: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  chipL: { fontFamily: fonts.regular, fontSize: 11, color: colors.subtle, marginTop: 1, maxWidth: 140 },
  calcRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 12 },
  calcDivider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  calcDot: { width: 8, height: 8, borderRadius: 4 },
  calcVal: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  note: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 18, color: colors.subtle, paddingHorizontal: 4 },
  field: { padding: 14, gap: 4 },
  fieldLabel: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  fieldHint: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepValRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 2 },
  stepInput: { fontFamily: fonts.bold, fontSize: 22, color: colors.text, minWidth: 56, padding: 0 },
  stepUnit: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  kBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  kBtnText: { fontFamily: fonts.semiBold, fontSize: 22, color: colors.text, marginTop: -2 },
  kcalRow: { flexDirection: 'row', alignItems: 'center', gap: 20, marginVertical: 6 },
  optRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  opt: { flex: 1, height: 42, borderRadius: 21, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  optOn: { backgroundColor: colors.text },
  optText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  optTextOn: { color: colors.onLight },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, padding: 12, backgroundColor: colors.raised },
  choiceOn: { borderWidth: 1, borderColor: colors.text },
  choiceTitle: { fontFamily: fonts.semiBold, fontSize: 14.5, color: colors.text },
  choiceSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 2 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16 },
  goalOn: { borderColor: colors.text },
  goalKcal: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
  footer: { paddingHorizontal: 16, paddingBottom: 8, paddingTop: 8 },
});
