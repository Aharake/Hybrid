import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TrackerTabBar } from '@/components/tracker/TrackerTabBar';
import { MetricIcon } from '@/components/tracker/iconMap';
import { TrChevLeftIcon, TrChevRightIcon } from '@/icons';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { useTrackerStore, ACTIVITY_ICONS } from '@/store/trackerStore';
import type { ActivityItem } from '@/store/trackerStore';
import { activityMeta, activityWhen } from '@/engine/records';
import { dayKey } from '@/engine/dates';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const WORKOUT = colors.green; // a day with a workout
const RUN = colors.running; // a day with a run
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

interface DayInfo {
  workouts: ActivityItem[];
  runs: ActivityItem[];
  other: ActivityItem[];
}

// Every day you trained, at a glance: green when you did a workout, blue when you
// ran, both colours when you did both. Tap a day to see what you did.
export function ActivityCalendarScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { activities, getActivityRoute, openActivityDetail, unitSystem } = useTrackerStore();
  const [monthOffset, setMonthOffset] = useState(0);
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

  const goToday = () => {
    setMonthOffset(0);
    setSelected(todayKey);
  };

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

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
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
                    <View style={[styles.dayCircle, isToday && styles.dayCircleToday, isSelected && styles.dayCircleSelected]}>
                      {hasWorkout && hasRun ? (
                        <View style={styles.fillBoth}>
                          <View style={{ flex: 1, backgroundColor: WORKOUT }} />
                          <View style={{ flex: 1, backgroundColor: RUN }} />
                        </View>
                      ) : hasWorkout ? (
                        <View style={[styles.fill, { backgroundColor: WORKOUT }]} />
                      ) : hasRun ? (
                        <View style={[styles.fill, { backgroundColor: RUN }]} />
                      ) : null}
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
          <View style={{ gap: 8 }}>
            {selectedList.map((a, i) => {
              const route = getActivityRoute(a);
              const onPress = route
                ? () => {
                    openActivityDetail(activities.indexOf(a));
                    navigation.navigate(route);
                  }
                : undefined;
              return (
                <Pressable key={`${a.type}-${a.date}-${i}`} style={styles.row} onPress={onPress} disabled={!onPress}>
                  <View style={styles.ico}>
                    <MetricIcon id={ACTIVITY_ICONS[a.type]} size={17} color={colors.accent200} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{a.title}</Text>
                    <Text style={styles.rowMeta}>{activityMeta(a, unitSystem)}</Text>
                  </View>
                  <Text style={styles.rowTime}>{activityWhen(a)}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Text style={styles.empty}>Nothing logged on this day.</Text>
        )}
      </ScrollView>
      <TrackerTabBar active="HomeTab" />
    </SafeAreaView>
  );
}

const CELL = 42;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18 },
  iconBtnRound: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  todayLink: { fontFamily: fonts.medium, fontSize: 13.5, color: colors.accent200 },
  scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 130, gap: 14 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, paddingVertical: 16, paddingHorizontal: 10 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, paddingHorizontal: 4 },
  navBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  monthLabel: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, fontFamily: fonts.semiBold, color: colors.neutral500, marginBottom: 4 },
  cell: { width: `${100 / 7}%`, alignItems: 'center', justifyContent: 'center', height: CELL + 2 },
  dayCircle: { width: CELL - 4, height: CELL - 4, borderRadius: (CELL - 4) / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1.5, borderColor: 'transparent' },
  dayCircleToday: { borderColor: colors.neutral500 },
  dayCircleSelected: { borderColor: colors.text },
  fill: { ...StyleSheet.absoluteFillObject, opacity: 0.92 },
  fillBoth: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', opacity: 0.92 },
  dayNum: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.neutral700 },
  dayNumOn: { color: '#fff' },
  otherDot: { position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.neutral500 },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 22, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontFamily: fonts.medium, fontSize: 12, color: colors.neutral600 },
  summary: { textAlign: 'center', fontFamily: fonts.medium, fontSize: 12.5, color: colors.neutral500 },
  dayHeading: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 18, padding: 11 },
  ico: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.neutral200, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14, color: colors.text, fontFamily: fonts.regular },
  rowMeta: { fontSize: 11.5, color: colors.neutral500, marginTop: 2, fontFamily: fonts.regular },
  rowTime: { fontSize: 11, color: colors.neutral500, fontFamily: fonts.regular },
  empty: { fontFamily: fonts.regular, fontSize: 13, color: colors.neutral500 },
});
