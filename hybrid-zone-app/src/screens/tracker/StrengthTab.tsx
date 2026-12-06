import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TrackerTabBar } from '@/components/tracker/TrackerTabBar';
import { AddSetSheet } from '@/components/tracker/AddSetSheet';
import { Sheet } from '@/components/tracker/Sheet';
import { ChooseProgramSheet, programIcon } from '@/components/tracker/ChooseProgramSheet';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { PageTitleParts, RoundButton, card } from '@/components/tracker/v2';
import { NavWorkoutIcon, TrChartIcon, TrCheckIcon, TrChevRightIcon, TrHistoryIcon, TrPlayIcon, TrPlusIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { DAY_FULL_MAP, getTodayShort } from '@/engine/calendar';
import { buildExerciseHistory } from '@/engine/exerciseHistory';
import { useTrackerStore, activeSessions, type SessionKey } from '@/store/trackerStore';
import { useProgramInfo } from '@/hooks/useProgramInfo';
import { liftTarget } from '@/engine/programEngine';
import { computeProgress } from '@/engine/progress';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

// Workout tab: your program, today's workout (or swap in another day's), and quick
// ways to start an empty workout or repeat a past one.
export function StrengthTab() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { sessions, workoutLogs, workout, activeSessionKey, setActiveSessionKey, startWorkout } = useTrackerStore();
  const program = useProgramInfo();
  const [changeOpen, setChangeOpen] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const [swapKey, setSwapKey] = useState<SessionKey | null>(null);
  // The three lifts that have gained the most (last 90 days, else all time).
  const topLifts = useMemo(() => {
    const recent = computeProgress(workoutLogs, 90).exercises;
    const list = recent.length ? recent : computeProgress(workoutLogs, null).exercises;
    return list.filter((e) => e.pct > 0).slice(0, 3);
  }, [workoutLogs]);

  const live = activeSessions(sessions);
  const todayFull = DAY_FULL_MAP[getTodayShort()];
  const scheduledKey = Object.keys(live).find((k) => live[k].day === todayFull) ?? null;
  const todayKey = swapKey && live[swapKey] ? swapKey : scheduledKey;
  const sess = todayKey ? live[todayKey] : null;
  const groups = sess ? sess.muscleGroups.map((m) => m.name).join(', ') : '';
  const resuming = workout.active && activeSessionKey === todayKey;
  const accent = program.def?.accent ?? colors.strength;

  const start = () => {
    if (!todayKey) return;
    if (!resuming) {
      if (workout.active) {
        navigation.navigate('SessionOverview');
        return;
      }
      setActiveSessionKey(todayKey);
      startWorkout();
    }
    navigation.navigate('SessionOverview');
  };
  const repsFor = (name: string) => buildExerciseHistory(name, workoutLogs, 1)[0]?.sets[0]?.reps ?? 8;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <PageTitleParts
          line1="Build"
          line2={
            <>
              your <Text style={{ color: colors.strength }}>strength</Text>
            </>
          }
          right={
            <RoundButton label="Progress and analytics" onPress={() => navigation.navigate('AnalyticsHub')}>
              <TrChartIcon size={18} color={colors.text} />
            </RoundButton>
          }
        />

        {/* Program */}
        <Pressable style={[card, styles.program]} onPress={() => navigation.navigate('YourProgram')} accessibilityRole="button" accessibilityHint="Opens your program">
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
            <Defs>
              <RadialGradient id="prog-glow-g" cx="100%" cy="0%" r="75%">
                <Stop offset="0" stopColor={colors.strength} stopOpacity={0.42} />
                <Stop offset="1" stopColor={colors.strength} stopOpacity={0} />
              </RadialGradient>
              <RadialGradient id="prog-glow-b" cx="0%" cy="100%" r="75%">
                <Stop offset="0" stopColor={colors.running} stopOpacity={0.38} />
                <Stop offset="1" stopColor={colors.running} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#prog-glow-g)" />
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#prog-glow-b)" />
          </Svg>
          <View style={styles.programTop}>
            <Text style={styles.overline}>Your program</Text>
            <Pressable style={styles.changeBtn} onPress={() => setChangeOpen(true)} accessibilityRole="button">
              <Text style={styles.changeText}>Change</Text>
            </Pressable>
          </View>
          <View style={styles.programMain}>
            <View style={[styles.badge, { backgroundColor: `${accent}24` }]}>
              {program.def ? programIcon(program.def, 24) : <NavWorkoutIcon size={24} color={colors.strength} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.programName} numberOfLines={1}>
                {program.name}
              </Text>
              <Text style={styles.programMeta}>
                Week {program.week}
                {program.weeks ? ` of ${program.weeks}` : ''} · {program.lifts} {program.lifts === 1 ? 'lift' : 'lifts'}
                {program.runs ? ` + ${program.runs} ${program.runs === 1 ? 'run' : 'runs'}` : ''}
              </Text>
            </View>
            <TrChevRightIcon size={18} color={colors.subtle} />
          </View>
          {!!program.weeks && (
            <View style={styles.weekBars}>
              {Array.from({ length: program.weeks }, (_, i) => (
                <View key={i} style={[styles.weekBar, { backgroundColor: i + 1 < program.week ? colors.strength : i + 1 === program.week ? colors.running : colors.line }]} />
              ))}
            </View>
          )}
        </Pressable>

        {/* Today */}
        {sess && todayKey ? (
          <View style={styles.todayCard}>
            <View style={styles.todayTop}>
              <View style={styles.todayBadge}>
                <View style={styles.todayDot} />
                <Text style={styles.todayBadgeText}>TODAY</Text>
              </View>
              <Pressable onPress={() => setSwapOpen(true)} hitSlop={8} accessibilityRole="button">
                <Text style={styles.swap}>Swap day</Text>
              </Pressable>
            </View>
            <Text style={styles.todayTitle}>{todayKey}</Text>
            <Text style={styles.todayMeta}>
              {sess.exercises.length} exercises · {sess.duration} min{groups ? ` · ${groups}` : ''}
            </Text>
            <View style={{ marginTop: 6 }}>
              {sess.exercises.slice(0, 2).map((ex, i) => (
                <View key={ex.id} style={[styles.todayRow, i === 0 && styles.todayDivider]}>
                  <View style={styles.todayNum}>
                    <Text style={styles.todayNumText}>{i + 1}</Text>
                  </View>
                  <Text style={styles.todayEx} numberOfLines={1}>
                    {ex.name}
                  </Text>
                  <Text style={styles.todaySets}>
                    {(() => {
                      const t = liftTarget(program.plan, todayKey, ex.name);
                      return t ? `${t.sets} × ${t.reps}` : `${ex.sets} × ${repsFor(ex.name)}`;
                    })()}
                  </Text>
                </View>
              ))}
            </View>
            <Pressable style={styles.todayBtn} onPress={start} accessibilityRole="button">
              <TrPlayIcon size={14} color={colors.text} />
              <Text style={styles.todayBtnText}>{resuming ? 'Resume workout' : workout.active ? 'Workout in progress' : 'Start workout'}</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.rest}>
            <Text style={styles.restTitle}>Rest day</Text>
            <Text style={styles.restSub}>Nothing scheduled today. Swap in another day's workout, or start an empty one.</Text>
            {Object.keys(live).length > 0 && (
              <Pressable onPress={() => setSwapOpen(true)} style={styles.restSwap}>
                <Text style={styles.restSwapText}>Do another day's workout</Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Quick start */}
        <View style={styles.quickRow}>
          <Pressable style={[card, styles.quick]} onPress={() => navigation.navigate('CustomWorkout')} accessibilityRole="button">
            <View style={styles.quickIco}>
              <TrPlusIcon size={16} color={colors.text} />
            </View>
            <Text style={styles.quickTitle}>Empty workout</Text>
            <Text style={styles.quickSub}>Start blank and log as you go</Text>
          </Pressable>
          <Pressable style={[card, styles.quick]} onPress={() => navigation.navigate('RepeatWorkout')} accessibilityRole="button">
            <View style={styles.quickIco}>
              <TrHistoryIcon size={16} color={colors.text} />
            </View>
            <Text style={styles.quickTitle}>Repeat workout</Text>
            <Text style={styles.quickSub}>Pick one of your past workouts</Text>
          </Pressable>
        </View>

        <Pressable style={[card, styles.progressCard]} onPress={() => navigation.navigate('Progress')} accessibilityRole="button" accessibilityHint="Opens your full progress">
          <View style={styles.progressHead}>
            <Text style={styles.linkText}>Progress</Text>
            <TrChevRightIcon size={14} color={colors.faint} />
          </View>
          {topLifts.length === 0 ? (
            <Text style={styles.restSub2}>Log the same lift in two workouts and your top progress shows up here.</Text>
          ) : (
            <View style={{ gap: 2 }}>
              <Text style={styles.progressSub}>Your top {topLifts.length === 1 ? 'lift' : `${topLifts.length} lifts`}</Text>
              {topLifts.map((e, i) => (
                <View key={e.name} style={[styles.progressRow, i > 0 && styles.progressDivider]}>
                  <Text style={styles.progressRank}>{i + 1}</Text>
                  <Text style={styles.progressName} numberOfLines={1}>
                    {e.name}
                  </Text>
                  <Text style={styles.progressPct}>+{e.pct}%</Text>
                </View>
              ))}
            </View>
          )}
        </Pressable>
      </ScrollView>
      <TrackerTabBar active="StrengthTab" />
      <AddSetSheet />
      <ChooseProgramSheet visible={changeOpen} onClose={() => setChangeOpen(false)} />
      <Sheet visible={swapOpen} onClose={() => setSwapOpen(false)} title="Swap today's workout" zIndex={60}>
        <Text style={styles.sheetLead}>Do another session from this week today. Your schedule doesn't change.</Text>
        {Object.keys(live).map((k) => {
          const on = k === todayKey;
          return (
            <Pressable
              key={k}
              style={[card, styles.swapRow, on && { borderColor: colors.text }]}
              onPress={() => {
                setSwapKey(k === scheduledKey ? null : k);
                setSwapOpen(false);
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.swapName}>{k}</Text>
                <Text style={styles.swapSub}>
                  {live[k].day} · {live[k].exercises.length} exercises
                </Text>
              </View>
              {on && <TrCheckIcon size={16} color={colors.text} />}
            </Pressable>
          );
        })}
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40, gap: 12 },
  program: { padding: 18, gap: 14, borderRadius: 28, overflow: 'hidden' },
  programTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  programMain: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  weekBars: { flexDirection: 'row', gap: 3 },
  weekBar: { flex: 1, height: 6, borderRadius: 3 },
  badge: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.muted },
  programName: { fontFamily: fonts.bold, fontSize: 25, letterSpacing: -0.6, color: colors.text },
  programMeta: { fontFamily: fonts.regular, fontSize: 13.5, color: colors.muted, marginTop: 3 },
  changeBtn: { height: 36, paddingHorizontal: 16, borderRadius: 17, backgroundColor: colors.raised, justifyContent: 'center' },
  changeText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  todayCard: { backgroundColor: colors.todayCard, borderRadius: 26, padding: 18, gap: 4 },
  todayTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  todayBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.todayDivider, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  todayDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: colors.strength },
  todayBadgeText: { fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 1.3, color: colors.onLight },
  swap: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.ghost },
  todayTitle: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.8, color: colors.onLight, marginTop: 8 },
  todayMeta: { fontFamily: fonts.medium, fontSize: 13, color: colors.subtle },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  todayDivider: { borderBottomWidth: 1, borderBottomColor: colors.todayDivider },
  todayNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.todayNum, alignItems: 'center', justifyContent: 'center' },
  todayNumText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.ghost },
  todayEx: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15, color: colors.onLight },
  todaySets: { fontFamily: fonts.medium, fontSize: 14, color: colors.subtle },
  todayBtn: { marginTop: 10, height: 52, borderRadius: 26, backgroundColor: colors.onLight, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  todayBtnText: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.text },
  rest: { backgroundColor: colors.todayCard, padding: 20, gap: 6, borderRadius: 26 },
  restTitle: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.8, color: colors.onLight },
  restSub: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.subtle },
  restSub2: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, color: colors.subtle },
  restSwap: { alignSelf: 'flex-start', marginTop: 8, height: 40, paddingHorizontal: 18, borderRadius: 20, backgroundColor: colors.onLight, justifyContent: 'center' },
  restSwapText: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  quickRow: { flexDirection: 'row', gap: 10 },
  quick: { flex: 1, padding: 14, gap: 4 },
  quickIco: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  quickTitle: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  quickSub: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.subtle },
  progressCard: { padding: 16, gap: 10, borderRadius: 20 },
  progressHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginBottom: 4 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  progressDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  progressRank: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.raised, textAlign: 'center', lineHeight: 22, fontFamily: fonts.semiBold, fontSize: 11.5, color: colors.muted, overflow: 'hidden' },
  progressName: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  progressPct: { fontFamily: fonts.bold, fontSize: 15, color: colors.strength },
  linkText: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  sheetLead: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: -8 },
  swapRow: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 18 },
  swapName: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  swapSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 2 },
});
