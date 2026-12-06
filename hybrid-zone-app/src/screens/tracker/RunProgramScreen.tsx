import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrangeWeekSheet } from '@/components/tracker/ArrangeSheets';
import { ChooseRunProgramSheet } from '@/components/tracker/ChooseRunProgramSheet';
import { RunProgramCard } from '@/components/tracker/RunProgramCard';
import { PrimaryButton } from '@/components/tracker/v2';
import { NavRunIcon, TrCheckIcon, TrChevLeftIcon, TrChevRightIcon, TrPencilIcon, TrPlayIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { DAY_LABELS, getTodayShort, type DayLabel } from '@/engine/calendar';
import { startOfWeekMonday } from '@/engine/dates';
import { fmtDistance } from '@/engine/units';
import { isOptionalRun } from '@/engine/runPrograms';
import { useTrackerStore, activeRuns } from '@/store/trackerStore';
import { useRunProgramInfo } from '@/hooks/useRunProgram';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const BLUE = colors.running;
const DAY = 86_400_000;

// The week of your run program, day by day: runs, the optional one and rest days.
export function RunProgramScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { runSessions, unitSystem, activities, workout, openRunTracker } = useTrackerStore();
  const info = useRunProgramInfo();
  const [changeOpen, setChangeOpen] = useState(false);
  const [arrangeOpen, setArrangeOpen] = useState(false);
  const today = getTodayShort();
  const monday = startOfWeekMonday(Date.now());
  const range = `${new Date(monday).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${new Date(monday + 6 * DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;

  const runDays = DAY_LABELS.filter((d) => runSessions[d]);
  const restDays = DAY_LABELS.filter((d) => !runSessions[d] || runSessions[d]?.paused);
  const done = useMemo(() => {
    const out: Partial<Record<DayLabel, boolean>> = {};
    DAY_LABELS.forEach((d, i) => {
      const s = monday + i * DAY;
      out[d] = activities.some((a) => a.type === 'running' && a.date >= s && a.date < s + DAY);
    });
    return out;
  }, [activities, monday]);
  const todayRun = runSessions[today] && !runSessions[today]?.paused ? runSessions[today] : null;
  const total = DAY_LABELS.reduce((n, d) => n + (runSessions[d] && !runSessions[d]?.paused ? runSessions[d]!.distance : 0), 0);

  const detail = (d: DayLabel) => {
    const r = runSessions[d]!;
    if (isOptionalRun(r)) return `${d.toUpperCase()} · ${r.zoneDetail}`;
    return `${d.toUpperCase()} · ${fmtDistance(r.distance, unitSystem)} · ${r.zoneDetail}`;
  };

  const nextText = (n: NonNullable<typeof info.next>) => {
    const long = Object.values(n.runs).find((r) => r && (r.type === 'Long run' || r.type === 'Race day'));
    return long ? `${fmtDistance(n.totalKm, unitSystem)} · ${long.type} ${fmtDistance(long.distance, unitSystem)}` : `${fmtDistance(n.totalKm, unitSystem)} · ${n.phase}`;
  };

  const start = () => {
    if (workout.active) return;
    navigation.goBack();
    openRunTracker();
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable style={styles.round} onPress={() => navigation.goBack()} accessibilityLabel="Back">
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Your run program</Text>
        <Pressable style={styles.edit} onPress={() => setArrangeOpen(true)} accessibilityRole="button">
          <TrPencilIcon size={13} color={colors.text} />
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <RunProgramCard info={info} unitSystem={unitSystem} onChange={() => setChangeOpen(true)} />

        {info.def ? (
          <>
            <View style={styles.weekHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.weekTitle}>
                  Week {info.week} · {fmtDistance(Math.round(total), unitSystem)}
                </Text>
                <Text style={styles.sub}>
                  {range}
                  {info.plan?.phase ? ` · ${info.plan.phase}${info.plan.phase.includes('week') || info.plan.phase === 'Taper' ? '' : ' phase'}` : ''}
                </Text>
              </View>
            </View>

            <View style={styles.grid}>
              {runDays.map((d) => {
                const r = runSessions[d]!;
                const opt = isOptionalRun(r);
                const isToday = d === today && !r.paused;
                return (
                  <View key={d} style={[styles.dayCard, opt && styles.dayOptional, done[d] && !opt && { opacity: 0.6 }, r.paused && !opt && { opacity: 0.45 }]}>
                    <View style={styles.dayTop}>
                      {done[d] ? (
                        <View style={[styles.dayIcon, { backgroundColor: colors.green }]}>
                          <TrCheckIcon size={12} color={colors.onLight} />
                        </View>
                      ) : (
                        <View style={styles.dayIcon}>
                          <NavRunIcon size={14} color={opt ? colors.muted : BLUE} />
                        </View>
                      )}
                      {isToday ? (
                        <Text style={styles.todayTag}>TODAY</Text>
                      ) : opt ? (
                        <Text style={styles.optTag}>{r.paused ? 'OPTIONAL' : 'ON'}</Text>
                      ) : null}
                    </View>
                    <View style={{ gap: 2 }}>
                      <Text style={styles.dayName} numberOfLines={1}>
                        {r.type}
                      </Text>
                      <Text style={[styles.daySub, opt && { color: colors.muted }]} numberOfLines={2}>
                        {detail(d)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {!!restDays.filter((d) => !runSessions[d]).length && (
              <View style={styles.rest}>
                <Text style={styles.restName}>Rest days</Text>
                <Text style={styles.restSub} numberOfLines={1}>
                  {restDays.filter((d) => !runSessions[d]).join(' · ')} — rest or strength
                </Text>
              </View>
            )}

            {info.next && (
              <View style={styles.next}>
                <View style={{ gap: 2 }}>
                  <Text style={styles.nextLabel}>Next week · Week {info.next.week}</Text>
                  <Text style={styles.nextVal}>{nextText(info.next)}</Text>
                </View>
                <TrChevRightIcon size={16} color={colors.subtle} />
              </View>
            )}
          </>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No run program yet</Text>
            <Text style={styles.sub}>Pick Couch to 5K, a half or full marathon, or set your own goal.</Text>
          </View>
        )}
      </ScrollView>
      {todayRun && (
        <View style={styles.footer}>
          <PrimaryButton label={`Start today · ${todayRun.type}`} onPress={start} icon={<TrPlayIcon size={15} color={colors.onLight} />} />
        </View>
      )}
      <ChooseRunProgramSheet visible={changeOpen} onClose={() => setChangeOpen(false)} />
      <ArrangeWeekSheet visible={arrangeOpen} onClose={() => setArrangeOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  edit: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.raised, flexDirection: 'row', alignItems: 'center', gap: 6 },
  editText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  scroll: { padding: 16, gap: 12, paddingBottom: 30 },
  weekHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2, marginTop: 4 },
  weekTitle: { fontFamily: fonts.semiBold, fontSize: 20, color: colors.text },
  sub: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayCard: { width: '48.5%', height: 128, borderRadius: 22, padding: 14, justifyContent: 'space-between', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  dayOptional: { backgroundColor: colors.bg, borderStyle: 'dashed', borderColor: colors.neutral400 },
  dayTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  todayTag: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1, color: colors.text, backgroundColor: BLUE, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  optTag: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1, color: colors.muted },
  dayName: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  daySub: { fontFamily: fonts.regular, fontSize: 11, color: colors.subtle },
  rest: { borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 10 },
  restName: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  restSub: { flex: 1, fontFamily: fonts.regular, fontSize: 12, color: colors.subtle },
  next: { borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nextLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  nextVal: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  empty: { borderRadius: 20, padding: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, gap: 6 },
  emptyTitle: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.text },
  footer: { paddingHorizontal: 16, paddingBottom: 8, paddingTop: 8 },
});
