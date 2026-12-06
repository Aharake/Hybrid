import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TrackerTabBar } from '@/components/tracker/TrackerTabBar';
import { DayCell } from '@/components/tracker/DayCell';
import { StreakCards } from '@/components/tracker/StreakCards';
import { dayStreaks } from '@/engine/streak';
import { YearCalendar } from '@/components/tracker/YearCalendar';
import { TrChevLeftIcon, TrChevRightIcon } from '@/icons';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { useTrackerStore } from '@/store/trackerStore';
import type { ActivityItem } from '@/store/trackerStore';
import { fmtDistance, type UnitSystem } from '@/engine/units';
import { dayKey } from '@/engine/dates';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const WORKOUT = colors.green; // a day with a workout
const RUN = colors.running; // a day with a run
const CELL_SIZE = 38;
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// "29:55" or "1:18:40" for a duration given in minutes.
function fmtDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes * 60));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const ss = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

// One plain line per activity: "Lower B · 6 exercises · 52 min" / "Easy Run · 5.1 km · 29:55".
function activityLine(a: ActivityItem, unitSystem: UnitSystem): string {
  if (a.runStats) return [a.title, fmtDistance(a.runStats.distance, unitSystem), fmtDuration(a.runStats.duration)].join(' · ');
  if (a.strengthStats) {
    const n = a.strengthStats.exercises.length;
    const parts = [a.title.replace(/ Workout$/i, '')];
    if (n > 0) parts.push(`${n} ${n === 1 ? 'exercise' : 'exercises'}`);
    if (a.strengthStats.duration) parts.push(`${a.strengthStats.duration} min`);
    return parts.join(' · ');
  }
  const parts = [a.title];
  if (a.otherStats?.distance) parts.push(fmtDistance(a.otherStats.distance, unitSystem));
  if (a.otherStats?.duration) parts.push(`${Math.round(a.otherStats.duration)} min`);
  return parts.join(' · ');
}

interface DayInfo {
  workouts: ActivityItem[];
  runs: ActivityItem[];
  other: ActivityItem[];
}

// Every day you trained, at a glance: green when you did a workout, blue when you
// ran, both colours when you did both. Tap a day to see what you did.
export function ActivityCalendarScreen() {
  return <CalendarPanel />;
}

// The whole calendar (month / year, streaks, the chosen day's list). Home shows it
// embedded under its Today · Stats · Calendar switch; the stand-alone screen wraps it.
export function CalendarPanel({ embedded }: { embedded?: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { activities, getActivityRoute, openActivityDetail, unitSystem } = useTrackerStore();
  const [monthOffset, setMonthOffset] = useState(0);
  const [view, setView] = useState<'month' | 'year'>('month');
  const [yearShown, setYearShown] = useState(new Date().getFullYear());
  const [selected, setSelected] = useState<string>(dayKey(Date.now()));

  const byDay = useMemo(() => {
    const map = new Map<string, DayInfo>();
    activities.forEach((a) => {
      const k = dayKey(a.date);
      const info = map.get(k) ?? { workouts: [], runs: [], other: [] };
      if (a.type === 'strength') info.workouts.push(a);
      else if (a.type === 'running') info.runs.push(a);
      else info.other.push(a);
      map.set(k, info);
    });
    return map;
  }, [activities]);

  const getYearDay = useCallback(
    (k: string) => {
      const info = byDay.get(k);
      return info ? { workout: info.workouts.length > 0, run: info.runs.length > 0 } : undefined;
    },
    [byDay]
  );

  const streaks = useMemo(() => {
    const keys = new Set<string>();
    byDay.forEach((info, k) => {
      if (info.workouts.length || info.runs.length) keys.add(k);
    });
    return dayStreaks(keys);
  }, [byDay]);

  const base = new Date();
  base.setDate(1);
  base.setMonth(base.getMonth() + monthOffset);
  const year = base.getFullYear();
  const month = base.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leading = (new Date(year, month, 1).getDay() + 6) % 7; // Monday-first
  const todayKey = dayKey(Date.now());

  const cells: (number | null)[] = [...Array(leading).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const keyFor = (d: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  let workoutDays = 0;
  let runDays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const info = byDay.get(keyFor(d));
    if (info?.workouts.length) workoutDays++;
    if (info?.runs.length) runDays++;
  }

  const selectedInfo = byDay.get(selected);
  const selectedList = selectedInfo ? [...selectedInfo.workouts, ...selectedInfo.runs, ...selectedInfo.other].sort((a, b) => b.date - a.date) : [];
  const selectedDate = (() => {
    const [y, m, d] = selected.split('-').map(Number);
    return new Date(y, m - 1, d);
  })();
  const selectedLabel = selected === todayKey ? 'Today' : selectedDate.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

  const openMonthFromYear = (m: number) => {
    const now = new Date();
    setMonthOffset((yearShown - now.getFullYear()) * 12 + (m - now.getMonth()));
    setSelected(`${yearShown}-${String(m + 1).padStart(2, '0')}-01`);
    setView('month');
  };

  const goToday = () => {
    setYearShown(new Date().getFullYear());
    setMonthOffset(0);
    setSelected(todayKey);
  };

  const totalLogged = activities.filter((a) => a.type === 'strength' || a.type === 'running').length;
  const periodLogged = activities.filter((a) => {
    if (a.type !== 'strength' && a.type !== 'running') return false;
    const d = new Date(a.date);
    return view === 'year' ? d.getFullYear() === yearShown : d.getFullYear() === year && d.getMonth() === month;
  }).length;
  const toggleEl = (
      <View style={styles.toggle}>
        {(['month', 'year'] as const).map((v) => (
          <Pressable
            key={v}
            style={[styles.toggleBtn, view === v && styles.toggleBtnOn]}
            onPress={() => {
              if (v === 'year') setYearShown(year);
              setView(v);
            }}
          >
            <Text style={[styles.toggleText, view === v && styles.toggleTextOn]}>{v === 'month' ? 'Month' : 'Year'}</Text>
          </Pressable>
        ))}
      </View>

  );
  const content = (
    <>
        <StreakCards current={streaks.current} best={streaks.best} />
        {view === 'year' ? (
          <>
            <View style={styles.monthRow}>
              <Pressable style={styles.navBtn} onPress={() => setYearShown((y) => y - 1)} hitSlop={8}>
                <TrChevLeftIcon size={16} color={colors.neutral500} />
              </Pressable>
              <Text style={styles.monthLabel}>{yearShown}</Text>
              <Pressable style={styles.navBtn} onPress={() => setYearShown((y) => y + 1)} hitSlop={8}>
                <TrChevRightIcon size={16} color={colors.neutral500} />
              </Pressable>
            </View>
            <YearCalendar year={yearShown} getDay={getYearDay} todayKey={todayKey} onOpenMonth={openMonthFromYear} />
          </>
        ) : (
        <>
        <View style={styles.card}>
          <View style={styles.monthRow}>
            <Pressable style={styles.navBtn} onPress={() => setMonthOffset((m) => m - 1)} hitSlop={8}>
              <TrChevLeftIcon size={16} color={colors.neutral500} />
            </Pressable>
            <Text style={styles.monthLabel}>
              {MONTHS[month]} {year}
            </Text>
            <Pressable style={styles.navBtn} onPress={() => setMonthOffset((m) => m + 1)} hitSlop={8}>
              <TrChevRightIcon size={16} color={colors.neutral500} />
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((w, i) => (
              <Text key={i} style={styles.weekday}>
                {w}
              </Text>
            ))}
          </View>

          {weeks.map((week, wi) => (
            <View key={wi} style={styles.weekRow}>
              {week.map((d, di) => {
                if (d === null) return <View key={di} style={styles.cell} />;
                const k = keyFor(d);
                const info = byDay.get(k);
                const hasWorkout = !!info?.workouts.length;
                const hasRun = !!info?.runs.length;
                const isSelected = k === selected;
                const isToday = k === todayKey;
                return (
                  <Pressable key={di} style={styles.cell} onPress={() => setSelected(k)}>
                    <View style={styles.dayWrap}>
                      {(hasWorkout || hasRun) && (
                        <View style={styles.cellWrap}>
                          <DayCell workout={hasWorkout} run={hasRun} radius={11} />
                        </View>
                      )}
                      {(isToday || isSelected) && <View pointerEvents="none" style={[styles.dayRing, isSelected ? styles.dayRingSelected : styles.dayRingToday]} />}
                      <Text style={[styles.dayNum, (hasWorkout || hasRun) && styles.dayNumOn]}>{d}</Text>
                      {!hasWorkout && !hasRun && !!info?.other.length && <View style={styles.otherDot} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}

          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: WORKOUT }]} />
              <Text style={styles.legendText}>Workout</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: RUN }]} />
              <Text style={styles.legendText}>Run</Text>
            </View>
          </View>
        </View>

        <Text style={styles.summary}>
          {MONTHS[month]}: {workoutDays} {workoutDays === 1 ? 'workout day' : 'workout days'} · {runDays} {runDays === 1 ? 'run day' : 'run days'}
        </Text>

        <Text style={styles.dayHeading}>{selectedLabel}</Text>
        {selectedList.length ? (
          <View style={{ gap: 12 }}>
            {selectedList.map((a, i) => {
              const route = getActivityRoute(a);
              const onPress = route
                ? () => {
                    openActivityDetail(activities.indexOf(a));
                    navigation.navigate(route);
                  }
                : undefined;
              return (
                <Pressable key={`${a.type}-${a.date}-${i}`} onPress={onPress} disabled={!onPress} hitSlop={6}>
                  <Text style={styles.lineText}>{activityLine(a, unitSystem)}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Text style={styles.empty}>Nothing logged on this day.</Text>
        )}
        </>
        )}
    </>
  );
  if (embedded) {
    return (
      <View style={{ gap: 14 }}>
        {toggleEl}
        <View style={styles.sumRow}>
          <View style={styles.sumCard}>
            <Text style={styles.sumNum}>{periodLogged}</Text>
            <Text style={styles.sumLbl}>{view === 'year' ? 'Workouts this year' : 'Workouts this month'}</Text>
          </View>
          <View style={styles.sumCard}>
            <Text style={styles.sumNum}>{totalLogged}</Text>
            <Text style={styles.sumLbl}>Total workouts</Text>
          </View>
        </View>
        {content}
      </View>
    );
  }
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.topRow}>
        <Pressable style={styles.iconBtnRound} onPress={() => navigation.goBack()}>
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Calendar</Text>
        <Pressable onPress={goToday} hitSlop={8}>
          <Text style={styles.todayLink}>Today</Text>
        </Pressable>
      </View>

      {toggleEl}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {content}
      </ScrollView>
      <TrackerTabBar active="HomeTab" />
    </SafeAreaView>
  );
}

const CELL = 42;

const styles = StyleSheet.create({
  sumRow: { flexDirection: 'row', gap: 10 },
  sumCard: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 14 },
  sumNum: { fontFamily: fonts.bold, fontSize: 28, letterSpacing: -0.8, color: colors.text },
  sumLbl: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.muted, marginTop: 2 },
  screen: { flex: 1, backgroundColor: colors.bg },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18 },
  iconBtnRound: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  todayLink: { fontFamily: fonts.medium, fontSize: 13.5, color: colors.accent200 },
  scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 130, gap: 14 },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, paddingVertical: 16, paddingHorizontal: 10 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, paddingHorizontal: 4 },
  navBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  monthLabel: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, fontFamily: fonts.semiBold, color: colors.neutral500, marginBottom: 4 },
  cell: { width: `${100 / 7}%`, alignItems: 'center', justifyContent: 'center', height: CELL + 2 },
  dayWrap: { width: CELL, height: CELL, alignItems: 'center', justifyContent: 'center' },
  cellWrap: { position: 'absolute', width: CELL_SIZE, height: CELL_SIZE },
  toggle: { flexDirection: 'row', alignSelf: 'center', marginTop: 14, backgroundColor: colors.raised, borderRadius: 999, padding: 3 },
  toggleBtn: { paddingVertical: 7, paddingHorizontal: 22, borderRadius: 999 },
  toggleBtnOn: { backgroundColor: '#2a2a2e' },
  toggleText: { fontFamily: fonts.medium, fontSize: 13, color: colors.neutral500 },
  toggleTextOn: { color: colors.text },
  dayRing: { position: 'absolute', width: CELL, height: CELL, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  dayRingToday: { borderColor: colors.neutral500 },
  dayRingSelected: { borderColor: colors.text },
  dayNum: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.neutral700 },
  dayNumOn: { color: '#ededef' },
  otherDot: { position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.neutral500 },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 22, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  legendDot: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontFamily: fonts.medium, fontSize: 12, color: colors.neutral600 },
  summary: { textAlign: 'center', fontFamily: fonts.medium, fontSize: 12.5, color: colors.neutral500 },
  dayHeading: { fontFamily: fonts.semiBold, fontSize: 19, color: colors.text, marginTop: 10 },
  lineText: { fontFamily: fonts.regular, fontSize: 15.5, lineHeight: 22, color: colors.neutral500 },
  empty: { fontFamily: fonts.regular, fontSize: 13, color: colors.neutral500 },
});
