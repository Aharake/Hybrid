import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChooseProgramSheet, programIcon } from '@/components/tracker/ChooseProgramSheet';
import { ArrangeWeekSheet } from '@/components/tracker/ArrangeSheets';
import { Glow } from '@/components/tracker/Glow';
import { PrimaryButton, card } from '@/components/tracker/v2';
import { NavRunIcon, NavWorkoutIcon, TrCheckIcon, TrChevLeftIcon, TrChevRightIcon, TrPencilIcon, TrPlayIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { DAY_FULL_MAP, DAY_LABELS, getTodayShort, type DayLabel } from '@/engine/calendar';
import { addDays, startOfWeekMonday } from '@/engine/dates';
import { fmtDistance } from '@/engine/units';
import { useTrackerStore } from '@/store/trackerStore';
import { useProgramInfo, useProgramStore } from '@/hooks/useProgramInfo';
import { DAY_NOTES, PROGRAM_DISCLAIMER } from '@/engine/programData';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const DAY = 86_400_000;

interface Tile {
  key: string;
  day: DayLabel;
  kind: 'lift' | 'run';
  name: string;
  sub: string;
  paused: boolean;
  sessionKey?: string;
}

// The week of your program, day by day: lifts, runs and rest days. The arrows look at
// other weeks; "done" ticks show what you actually trained on each day.
export function YourProgramScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { sessions, runSessions, unitSystem, activities, workout, activeSessionKey, setActiveSessionKey, startWorkout, openRunTracker } = useTrackerStore();
  const program = useProgramInfo();
  const programId = useProgramStore((s) => s.meta?.id);
  const notes = (programId && DAY_NOTES[programId as keyof typeof DAY_NOTES]) || {};
  const [changeOpen, setChangeOpen] = useState(false);
  const [arrangeOpen, setArrangeOpen] = useState(false);
  const [viewWeek, setViewWeek] = useState<number | null>(null);

  const today = getTodayShort();
  const lastWeek = program.weeks ?? program.week;
  const week = Math.min(lastWeek, Math.max(1, viewWeek ?? program.week));
  const isThisWeek = week === program.week;
  const monday = startOfWeekMonday(Date.now() + (week - program.week) * 7 * DAY);
  const range = `${new Date(monday).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${new Date(addDays(monday, 6)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;

  const todayKey = Object.keys(sessions).find((k) => sessions[k].day === DAY_FULL_MAP[today] && !sessions[k].paused) ?? null;
  const todayRun = runSessions[today] && !runSessions[today]?.paused ? runSessions[today] : null;

  // Everything planned for each day, in day order.
  const tiles = useMemo<Tile[]>(() => {
    const out: Tile[] = [];
    DAY_LABELS.forEach((d) => {
      Object.keys(sessions)
        .filter((k) => sessions[k].day === DAY_FULL_MAP[d])
        .forEach((k) => {
          const s = sessions[k];
          out.push({ key: `lift:${k}`, day: d, kind: 'lift', name: k, sub: `${d.toUpperCase()} · ${s.paused ? 'switched off' : `${s.exercises.length} exercises · ${s.duration} min`}`, paused: !!s.paused, sessionKey: k });
        });
      const r = runSessions[d];
      if (r) {
        const dist = fmtDistance(r.distance, unitSystem);
        out.push({ key: `run:${d}`, day: d, kind: 'run', name: r.type, sub: `${d.toUpperCase()} · ${r.zoneTag === 'Z2' ? `${r.duration} min` : `${dist} · ${r.duration} min`}`, paused: !!r.paused });
      }
    });
    return out;
  }, [sessions, runSessions, unitSystem]);
  const restDays = DAY_LABELS.filter((d) => !tiles.some((t) => t.day === d && !t.paused));

  // Which days of the viewed week you trained.
  const trained = useMemo(() => {
    const out: Record<string, boolean> = {};
    DAY_LABELS.forEach((d, i) => {
      const s = addDays(monday, i);
      const e = addDays(monday, i + 1);
      out[`lift:${d}`] = activities.some((a) => a.type === 'strength' && a.date >= s && a.date < e);
      out[`run:${d}`] = activities.some((a) => a.type === 'running' && a.date >= s && a.date < e);
    });
    return out;
  }, [activities, monday]);

  const resuming = workout.active && activeSessionKey === todayKey;
  const startToday = () => {
    if (todayKey) {
      if (!workout.active) {
        setActiveSessionKey(todayKey);
        startWorkout();
      }
      navigation.navigate('SessionOverview');
    } else if (todayRun) {
      navigation.goBack();
      openRunTracker();
    }
  };

  const accent = program.def?.accent ?? colors.strength;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable style={styles.round} onPress={() => navigation.goBack()} accessibilityLabel="Back">
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Your program</Text>
        <Pressable
          style={styles.edit}
          onPress={() => navigation.navigate('ProgramEditor')}
          accessibilityRole="button"
        >
          <TrPencilIcon size={13} color={colors.text} />
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[card, styles.program]}>
          <Glow
            glows={[
              { color: colors.strength, opacity: 0.42, cx: '100%', cy: '0%', r: '75%' },
              { color: colors.running, opacity: 0.38, cx: '0%', cy: '100%', r: '75%' },
            ]}
          />
          <View style={styles.programTop}>
            <Text style={styles.overline}>Your program</Text>
            <Pressable style={styles.changeBtn} onPress={() => setChangeOpen(true)} accessibilityRole="button">
              <Text style={styles.changeText}>Change</Text>
            </Pressable>
          </View>
          <View style={styles.programMain}>
            <View style={[styles.badge, { backgroundColor: `${accent}24` }]}>{program.def ? programIcon(program.def, 24) : <NavWorkoutIcon size={24} color={colors.strength} />}</View>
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
          </View>
          {!!program.weeks && (
            <View style={styles.weekBars}>
              {Array.from({ length: program.weeks }, (_, i) => (
                <View key={i} style={[styles.weekBar, { backgroundColor: i + 1 < program.week ? colors.strength : i + 1 === program.week ? colors.running : colors.line }]} />
              ))}
            </View>
          )}
        </View>

        <View style={styles.weekHead}>
          <Pressable style={[styles.arrow, week <= 1 && styles.arrowOff]} disabled={week <= 1} onPress={() => setViewWeek(week - 1)} accessibilityLabel="Previous week" hitSlop={6}>
            <TrChevLeftIcon size={15} color={colors.text} />
          </Pressable>
          <View style={{ alignItems: 'center', flex: 1 }}>
            <Text style={styles.weekTitle}>Week {week}</Text>
            <Text style={styles.meta}>
              {range}
              {isThisWeek && program.phase ? ` · ${program.phase} phase` : week > program.week ? ' · coming up' : !isThisWeek ? ' · past' : ''}
            </Text>
          </View>
          <Pressable style={[styles.arrow, week >= lastWeek && styles.arrowOff]} disabled={week >= lastWeek} onPress={() => setViewWeek(week + 1)} accessibilityLabel="Next week" hitSlop={6}>
            <TrChevRightIcon size={15} color={colors.text} />
          </Pressable>
        </View>
        {isThisWeek && program.deload && <Text style={styles.deload}>Deload week: fewer sets, same weights.</Text>}

        <View style={styles.grid}>
          {tiles.map((t) => {
            const isToday = isThisWeek && t.day === today && !t.paused;
            const done = trained[`${t.kind}:${t.day}`] && !t.paused;
            const tint = t.kind === 'lift' ? colors.strength : colors.running;
            return (
              <Pressable
                key={t.key}
                style={[styles.dayCard, isToday && styles.dayToday, t.paused && { opacity: 0.45 }]}
                onPress={t.sessionKey ? () => (setActiveSessionKey(t.sessionKey!), navigation.navigate('SessionOverview')) : undefined}
                disabled={!t.sessionKey}
                accessibilityRole="button"
              >
                {!isToday && <Glow glows={[{ color: tint, opacity: 0.2, cx: '100%', cy: '100%', r: '90%' }]} />}
                <View style={styles.dayTop}>
                  {t.kind === 'lift' ? <NavWorkoutIcon size={18} color={isToday ? colors.onLight : colors.strength} /> : <NavRunIcon size={18} color={colors.running} />}
                  {isToday ? (
                    <Text style={styles.todayTag}>TODAY</Text>
                  ) : done ? (
                    <View style={[styles.check, { backgroundColor: tint }]}>
                      <TrCheckIcon size={13} color={colors.bg} />
                    </View>
                  ) : null}
                </View>
                <View style={{ gap: 2 }}>
                  <Text style={[styles.dayName, isToday && { color: colors.onLight }, done && !isToday && { color: colors.muted }]} numberOfLines={1}>
                    {t.name}
                  </Text>
                  <Text style={[styles.daySub, isToday && { color: '#6e6e73' }]} numberOfLines={1}>
                    {t.sub}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {restDays.map((d) => (
          <View key={d} style={styles.rest}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z" />
            </Svg>
            <Text style={styles.restName}>{notes[d] ?? 'Rest day'}</Text>
            <Text style={styles.restSub}>{d} · recover</Text>
          </View>
        ))}

        <Pressable onPress={() => setArrangeOpen(true)} style={styles.arrangeLink} hitSlop={8}>
          <Text style={styles.arrangeText}>Arrange week</Text>
        </Pressable>
        {!!program.plan && <Text style={styles.disclaimer}>{PROGRAM_DISCLAIMER}</Text>}
      </ScrollView>

      {(todayKey || todayRun) && (
        <View style={styles.footer}>
          <PrimaryButton
            label={resuming ? `Resume · ${todayKey}` : `Start today · ${todayKey ?? todayRun?.type}`}
            onPress={startToday}
            icon={<TrPlayIcon size={15} color={colors.onLight} />}
          />
        </View>
      )}
      <ChooseProgramSheet visible={changeOpen} onClose={() => setChangeOpen(false)} />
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
  weekHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  arrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  arrowOff: { opacity: 0.3 },
  weekTitle: { fontFamily: fonts.semiBold, fontSize: 18, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 2 },
  deload: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.muted, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayCard: { width: '48.5%', height: 128, borderRadius: 22, padding: 14, justifyContent: 'space-between', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  dayToday: { backgroundColor: colors.todayCard, borderColor: colors.todayCard },
  dayTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  todayTag: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1, color: colors.onLight, backgroundColor: colors.green, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
  check: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dayName: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  daySub: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.subtle },
  rest: { borderRadius: 20, paddingVertical: 16, paddingHorizontal: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 10 },
  restName: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.text },
  restSub: { fontFamily: fonts.regular, fontSize: 13, color: colors.subtle },
  arrangeLink: { alignSelf: 'center', paddingVertical: 4 },
  arrangeText: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  disclaimer: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.subtle, textAlign: 'center' },
  footer: { paddingHorizontal: 16, paddingBottom: 8, paddingTop: 8 },
});
