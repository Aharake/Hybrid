import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton, card } from '@/components/tracker/v2';
import { Sheet } from '@/components/tracker/Sheet';
import { TrChevLeftIcon, TrChevRightIcon, TrCheckIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useFoodStore } from '@/store/foodStore';
import { useTrackerStore, activeSessions, activeRuns } from '@/store/trackerStore';
import { ACTIVITY_LEVELS, GOALS, PROTEIN_PER_KG, activityForSessions, buildTarget, estimateTarget, macroSplit, splitWith, type BodyDetails, type Sex } from '@/engine/nutrition';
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
  // Protein and fat set by hand (Macro split → Edit); carbs follow from the calories.
  const [macros, setMacros] = useState<{ protein: number; fat: number } | null>(null);
  const [macroOpen, setMacroOpen] = useState(false);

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
  const split = macros ? splitWith(finalKcal, macros.protein, macros.fat) : macroSplit(finalKcal, b.weightKg);
  const activityLevel = ACTIVITY_LEVELS.reduce((best, l) => (Math.abs(l.factor - activity) < Math.abs(best.factor - activity) ? l : best), ACTIVITY_LEVELS[0]);

  const back = () => {
    if (step === 0 || (step === 1 && !target)) navigation.goBack();
    else setStep((s) => (s === 1 ? 0 : ((s - 1) as 1 | 2)));
  };
  const save = () => {
    saveBody(b);
    saveTarget({ ...buildTarget(b, activity, goal, finalKcal, macros ?? undefined), waterMl: target?.waterMl });
    navigation.goBack();
  };

  const shown = target && step === 0 ? target : null;

  const deltaText = (o: number) => (o === 0 ? '±0' : o > 0 ? `+${o}` : `−${-o}`);
  const [activityOpen, setActivityOpen] = useState(false);
  const goalLabel = GOALS.find((g) => g.id === (shown?.goal ?? goal))?.label;
  const savedNote = body ? (target ? 'Saved on your account' : 'From onboarding') : 'Used in the base metabolism formula';

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable style={styles.back} onPress={back} accessibilityLabel="Back">
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        {step === 0 ? (
          <>
            <Text style={styles.topTitle}>Calorie target</Text>
            <View style={{ width: 40 }} />
          </>
        ) : (
          <>
            <View style={styles.bars}>
              {[1, 2, 3].map((n) => (
                <View key={n} style={[styles.bar, n <= step && styles.barOn]} />
              ))}
            </View>
            <Text style={styles.stepCount}>{step}/3</Text>
          </>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {step === 0 && shown && (
          <>
            <View style={styles.summaryHead}>
              <Text style={styles.summaryOver}>YOUR DAILY TARGET</Text>
              <Text style={styles.summaryNum}>{fmt(shown.kcal)}</Text>
              <Text style={styles.summarySub}>kcal a day · {goalLabel}</Text>
            </View>
            <View style={styles.chips}>
              <Chip v={`${b.weightKg} kg`} l="Weight" />
              <Chip v={`${b.heightCm} cm`} l="Height" />
              <Chip v={`${b.age}`} l="Age" />
              <Chip v={activityLevel.label} l={activityLevel.sub.replace(' sessions a week', '×/week')} />
            </View>
            <View style={[card, styles.calcCard]}>
              <Text style={styles.calcHead}>HOW IT'S CALCULATED</Text>
              <CalcRow t="Base metabolism" s="Calories your body burns at rest" v={fmt(est.bmr)} />
              <CalcRow t="Daily activity" s="Movement and your training week" v={`+${fmt(est.activityKcal)}`} />
              <CalcRow t={`Goal: ${goalLabel}`} s={GOALS.find((g) => g.id === shown.goal)?.sub ?? ''} v={`${est.offset >= 0 ? '+' : '−'}${fmt(Math.abs(est.offset))}`} />
              <CalcRow t="Daily target" s={shown.custom ? 'Adjusted by you' : 'Hyvo estimate'} v={`${fmt(shown.kcal)} kcal`} strong last />
            </View>
            <Text style={styles.note}>
              Base metabolism uses the Mifflin-St Jeor formula from your weight, height and age{b.sex ? ' and sex' : ''}. It's an estimate — adjust it if your weight isn't moving the way you want.
            </Text>
          </>
        )}

        {step === 1 && (
          <>
            <View style={styles.titleBlock}>
              <Text style={styles.h1}>Anything changed?</Text>
              <Text style={styles.lead}>{body ? "We filled this in from your onboarding. Update anything that's different." : bodyLoaded ? 'Tell us a few basics to estimate your calories.' : 'Loading your details…'}</Text>
            </View>
            <Stepper label="Weight" value={b.weightKg} unit="kg" step={0.5} min={30} max={250} note={savedNote} onChange={(v) => setB({ ...b, weightKg: v })} />
            <Stepper label="Height" value={b.heightCm} unit="cm" step={1} min={120} max={230} note={savedNote} onChange={(v) => setB({ ...b, heightCm: v })} />
            <Stepper label="Age" value={b.age} unit="years" step={1} min={13} max={95} note={savedNote} onChange={(v) => setB({ ...b, age: v })} />
            {!body?.sex && (
              <View style={[card, styles.field]}>
                <Text style={styles.fieldLabel}>Sex</Text>
                <Text style={styles.fieldHint}>Used in the base metabolism formula</Text>
                <View style={styles.optRow}>
                  {(['male', 'female'] as Sex[]).map((sx) => (
                    <Pressable key={sx} style={[styles.opt, b.sex === sx && styles.optOn]} onPress={() => setB({ ...b, sex: sx })}>
                      <Text style={[styles.optText, b.sex === sx && styles.optTextOn]}>{sx === 'male' ? 'Male' : 'Female'}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            <Pressable style={[card, styles.field, styles.activityRow]} onPress={() => setActivityOpen((o) => !o)} accessibilityRole="button">
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel2}>Activity</Text>
                <Text style={styles.activityVal}>
                  {activityLevel.label} · {activityLevel.sub}
                </Text>
                <Text style={styles.fieldHint}>Based on your Hyvo training: {sessionsPerWeek} sessions a week</Text>
              </View>
              <View style={{ transform: [{ rotate: activityOpen ? '90deg' : '0deg' }] }}>
                <TrChevRightIcon size={16} color={colors.muted} />
              </View>
            </Pressable>
            {activityOpen && (
              <View style={{ gap: 8 }}>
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
            )}
          </>
        )}

        {step === 2 && (
          <>
            <View style={styles.titleBlock}>
              <Text style={styles.h1}>What's your goal?</Text>
              <Text style={styles.lead}>This sets your surplus or deficit on top of what you burn.</Text>
            </View>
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
                    setMacros(null);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.goalTitle, on && { color: colors.onLight }]}>{g.label}</Text>
                    <Text style={[styles.goalSub, on && { color: colors.subtle }]}>{g.sub}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.goalKcal, on && { color: colors.onLight }]}>{fmt(k)}</Text>
                    <Text style={[styles.goalSub, { marginTop: 2 }, on && { color: colors.subtle }]}>{deltaText(g.offset)} kcal</Text>
                  </View>
                </Pressable>
              );
            })}
          </>
        )}

        {step === 3 && (
          <>
            <View style={styles.titleBlock}>
              <Text style={styles.h1}>Your daily target</Text>
              <Text style={styles.lead}>Here's our estimate. Use − and + if you want to fine-tune it.</Text>
            </View>
            <View style={[card, styles.estimate]}>
              <View style={styles.estPill}>
                <Text style={styles.estPillText}>HYVO ESTIMATE</Text>
              </View>
              <View style={styles.kcalRow}>
                <HoldButton big label="−" accessibilityLabel="50 kcal less" onStep={(m) => setKcal((k) => Math.max(1200, (k ?? est.kcal) - 50 * m))} />
                <View style={{ alignItems: 'center' }}>
                  <Text style={styles.estNum}>{fmt(finalKcal)}</Text>
                  <Text style={styles.estSub}>kcal a day</Text>
                </View>
                <HoldButton big label="+" accessibilityLabel="50 kcal more" onStep={(m) => setKcal((k) => Math.min(6000, (k ?? est.kcal) + 50 * m))} />
              </View>
              <Text style={styles.estSub}>
                Steps of 50 kcal
                {kcal !== null && kcal !== est.kcal ? ' · ' : ''}
                {kcal !== null && kcal !== est.kcal && (
                  <Text style={{ color: colors.text, fontFamily: fonts.semiBold }} onPress={() => setKcal(null)}>
                    Reset to estimate
                  </Text>
                )}
              </Text>
            </View>
            <View style={[card, styles.macroCard]}>
              <View style={styles.macroHead}>
                <Text style={styles.macroTitle}>Macro split</Text>
                <Pressable onPress={() => setMacroOpen(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Edit macro split">
                  <Text style={styles.macroEdit}>Edit</Text>
                </Pressable>
              </View>
              <View style={styles.macroRow}>
                <Macro label="Protein" g={split.protein} kcalPer={4} total={finalKcal} color={colors.protein} />
                <Macro label="Carbs" g={split.carbs} kcalPer={4} total={finalKcal} color={colors.carbs} />
                <Macro label="Fat" g={split.fat} kcalPer={9} total={finalKcal} color={colors.fat} />
              </View>
              <Text style={styles.macroNote}>{macros ? 'Protein and fat set by you — carbs make up the rest.' : `Protein set at ${PROTEIN_PER_KG} g per kg to support your lifting.`}</Text>
            </View>
          </>
        )}
      </ScrollView>

      <MacroEditSheet visible={macroOpen} onClose={() => setMacroOpen(false)} kcal={finalKcal} protein={split.protein} fat={split.fat} custom={!!macros} onSave={(p, f) => setMacros({ protein: p, fat: f })} onReset={() => setMacros(null)} />

      <View style={styles.footer}>
        {step === 3 && <Text style={styles.footNote}>You can change this anytime from the Fuel tab.</Text>}
        {step === 0 && <PrimaryButton height={56} label="Update my target" onPress={() => setStep(1)} />}
        {step === 1 && <PrimaryButton height={56} label="Continue" onPress={() => setStep(2)} disabled={!bodyLoaded} />}
        {step === 2 && <PrimaryButton height={56} label="Continue" onPress={() => setStep(3)} />}
        {step === 3 && <PrimaryButton height={56} label="Save target" onPress={save} />}
      </View>
    </SafeAreaView>
  );
}

// Set protein and fat in grams; carbs are whatever calories are left.
function MacroEditSheet({ visible, onClose, kcal, protein, fat, custom, onSave, onReset }: { visible: boolean; onClose: () => void; kcal: number; protein: number; fat: number; custom: boolean; onSave: (p: number, f: number) => void; onReset: () => void }) {
  const [p, setP] = useState(String(protein));
  const [f, setF] = useState(String(fat));
  useEffect(() => {
    if (visible) {
      setP(String(protein));
      setF(String(fat));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);
  const num = (t: string) => Math.max(0, Math.round(parseFloat(t.replace(',', '.')) || 0));
  const preview = splitWith(kcal, num(p), num(f));
  const over = num(p) * 4 + num(f) * 9 > kcal;
  return (
    <Sheet visible={visible} onClose={onClose} title="Edit macro split" zIndex={60}>
      <Text style={styles.sheetHint}>Set protein and fat in grams. Carbs take the calories that are left of your {fmt(kcal)} kcal.</Text>
      <View style={styles.macroInputs}>
        <MacroInput label="Protein" value={p} onChange={setP} color={colors.protein} />
        <MacroInput label="Fat" value={f} onChange={setF} color={colors.fat} />
        <View style={styles.macroInput}>
          <Text style={styles.macroLabel}>Carbs</Text>
          <Text style={[styles.macroVal, { paddingVertical: 10 }]}>{preview.carbs} g</Text>
          <View style={[styles.macroDot, { backgroundColor: colors.carbs }]} />
        </View>
      </View>
      {over && <Text style={[styles.sheetHint, { color: colors.red }]}>That is more than your calories — lower protein or fat.</Text>}
      <PrimaryButton
        height={52}
        label="Use this split"
        disabled={over || num(p) <= 0}
        onPress={() => {
          onSave(num(p), num(f));
          onClose();
        }}
      />
      {custom && (
        <Pressable
          onPress={() => {
          onReset();
          onClose();
        }}
          style={{ alignItems: 'center', padding: 6 }}
        >
          <Text style={styles.macroEdit}>Reset to estimate</Text>
        </Pressable>
      )}
    </Sheet>
  );
}

function MacroInput({ label, value, onChange, color }: { label: string; value: string; onChange: (v: string) => void; color: string }) {
  return (
    <View style={styles.macroInput}>
      <Text style={styles.macroLabel}>{label}</Text>
      <TextInput style={styles.macroField} value={value} onChangeText={onChange} keyboardType="number-pad" returnKeyType="done" maxLength={3} selectTextOnFocus accessibilityLabel={`${label} in grams`} />
      <View style={[styles.macroDot, { backgroundColor: color }]} />
    </View>
  );
}

function Chip({ v, l }: { v: string; l: string }) {
  return (
    <View style={[card, styles.chip]}>
      <Text style={styles.chipV} numberOfLines={1}>
        {v}
      </Text>
      <Text style={styles.chipL} numberOfLines={1}>
        {l}
      </Text>
    </View>
  );
}

function CalcRow({ t, s, v, strong, last }: { t: string; s: string; v: string; strong?: boolean; last?: boolean }) {
  return (
    <View style={[styles.calcRow, styles.calcDivider]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.calcTitle, strong && { fontFamily: fonts.semiBold }]}>{t}</Text>
        {!!s && <Text style={styles.calcSub}>{s}</Text>}
      </View>
      <Text style={[styles.calcVal, strong && styles.calcValStrong]}>{v}</Text>
    </View>
  );
}

function Macro({ label, g, kcalPer, total, color }: { label: string; g: number; kcalPer: number; total: number; color: string }) {
  const share = total > 0 ? Math.min(1, (g * kcalPer) / total) : 0;
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroVal}>{g} g</Text>
      <View style={styles.macroTrack}>
        <View style={[styles.macroFill, { width: `${Math.round(share * 100)}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

// A round button that keeps going while it is held, and speeds up the longer it is held.
function HoldButton({ label, onStep, accessibilityLabel, big }: { label: string; onStep: (mult: number) => void; accessibilityLabel: string; big?: boolean }) {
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
    <Pressable style={[styles.kBtn, big && styles.kBtnBig]} onPressIn={start} onPressOut={stop} accessibilityLabel={accessibilityLabel}>
      <Text style={[styles.kBtnText, big && { fontSize: 26 }]}>{label}</Text>
    </Pressable>
  );
}

// Tap the number to type it, or press and hold − / + to run through the values.
function Stepper({ label, value, unit, step, min, max, note, onChange }: { label: string; value: number; unit: string; step: number; min: number; max: number; note: string; onChange: (v: number) => void }) {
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
      <View style={{ flex: 1, gap: 3 }}>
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
        <Text style={styles.fieldHint}>{note}</Text>
      </View>
      <HoldButton label="−" onStep={bump(-1)} accessibilityLabel={`${label} down`} />
      <HoldButton label="+" onStep={bump(1)} accessibilityLabel={`${label} up`} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingHorizontal: 16, paddingTop: 8 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  bars: { flex: 1, flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line },
  barOn: { backgroundColor: colors.text },
  stepCount: { width: 28, textAlign: 'right', fontFamily: fonts.semiBold, fontSize: 13, color: colors.muted },
  scroll: { padding: 16, gap: 14, paddingBottom: 24 },
  titleBlock: { gap: 8, paddingTop: 10, paddingHorizontal: 4 },
  h1: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 34, letterSpacing: -0.9, color: colors.text },
  lead: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.muted },
  summaryHead: { alignItems: 'center', gap: 4, paddingTop: 10 },
  summaryOver: { fontFamily: fonts.semiBold, fontSize: 12, letterSpacing: 1.7, color: colors.muted },
  summaryNum: { fontFamily: fonts.bold, fontSize: 64, lineHeight: 68, letterSpacing: -2.5, color: colors.text },
  summarySub: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', gap: 2 },
  chipV: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  chipL: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  calcCard: { borderRadius: 24, paddingHorizontal: 18, paddingTop: 4, paddingBottom: 6 },
  calcHead: { fontFamily: fonts.semiBold, fontSize: 13, letterSpacing: 1.5, color: colors.muted, paddingTop: 12, paddingBottom: 4 },
  calcRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  calcDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  calcTitle: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  calcSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 2 },
  calcVal: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.text },
  calcValStrong: { fontSize: 18 },
  note: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.subtle, paddingHorizontal: 4 },
  field: { paddingVertical: 14, paddingHorizontal: 16, gap: 4 },
  fieldLabel: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  fieldLabel2: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginBottom: 3 },
  fieldHint: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle },
  activityRow: { flexDirection: 'row', alignItems: 'center' },
  activityVal: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text, marginBottom: 3 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepValRow: { flexDirection: 'row', alignItems: 'baseline' },
  stepInput: { fontFamily: fonts.bold, fontSize: 24, letterSpacing: -0.5, color: colors.text, minWidth: 40, padding: 0 },
  stepUnit: { fontFamily: fonts.medium, fontSize: 15, color: colors.muted },
  kBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  kBtnBig: { width: 52, height: 52, borderRadius: 26 },
  kBtnText: { fontFamily: fonts.regular, fontSize: 22, color: colors.text, marginTop: -2 },
  optRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  opt: { flex: 1, height: 42, borderRadius: 21, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  optOn: { backgroundColor: colors.text },
  optText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  optTextOn: { color: colors.onLight },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, padding: 12, backgroundColor: colors.raised },
  choiceOn: { borderWidth: 1, borderColor: colors.text },
  choiceTitle: { fontFamily: fonts.semiBold, fontSize: 14.5, color: colors.text },
  choiceSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 2 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  goalOn: { backgroundColor: colors.text, borderColor: colors.text },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.onLight },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.onLight },
  goalTitle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  goalSub: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 3 },
  goalKcal: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  estimate: { borderRadius: 26, paddingVertical: 22, paddingHorizontal: 18, alignItems: 'center', gap: 14 },
  estPill: { backgroundColor: colors.text, borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10 },
  estPillText: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.5, color: colors.onLight },
  kcalRow: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  estNum: { fontFamily: fonts.bold, fontSize: 56, lineHeight: 58, letterSpacing: -2.2, color: colors.text },
  estSub: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  macroCard: { borderRadius: 22, padding: 16, gap: 12 },
  macroHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  macroTitle: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  macroRow: { flexDirection: 'row', gap: 14 },
  macroLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  macroVal: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  macroTrack: { height: 5, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  macroFill: { height: 5, borderRadius: 3 },
  macroEdit: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  sheetHint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.muted, marginTop: -6 },
  macroInputs: { flexDirection: 'row', gap: 10 },
  macroInput: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, gap: 4 },
  macroField: { fontFamily: fonts.bold, fontSize: 22, color: colors.text, padding: 0 },
  macroDot: { height: 4, borderRadius: 2, marginTop: 2 },
  macroNote: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle },
  footer: { paddingHorizontal: 16, paddingBottom: 12, paddingTop: 8, gap: 10 },
  footNote: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, textAlign: 'center' },
});
