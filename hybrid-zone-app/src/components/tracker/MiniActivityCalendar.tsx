import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { useTrackerStore } from '@/store/trackerStore';
import { dayKey } from '@/engine/dates';
import { DayCell, RUN_COLOR, WORKOUT_COLOR } from './DayCell';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CELL = 34;
const SQUARE = 30;

// This month at a glance, for the Account page: green squares for days you lifted,
// blue for days you ran. Tapping it opens the full calendar.
export function MiniActivityCalendar({ onOpen }: { onOpen: () => void }) {
  const activities = useTrackerStore((s) => s.activities);

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leading = (new Date(year, month, 1).getDay() + 6) % 7; // Monday-first
  const todayKey = dayKey(Date.now());
  const keyFor = (d: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  const days = useMemo(() => {
    const map = new Map<string, { workout: boolean; run: boolean }>();
    activities.forEach((a) => {
      if (a.type !== 'strength' && a.type !== 'running') return;
      const k = dayKey(a.date);
      const cur = map.get(k) ?? { workout: false, run: false };
      if (a.type === 'strength') cur.workout = true;
      else cur.run = true;
      map.set(k, cur);
    });
    return map;
  }, [activities]);

  const cells: (number | null)[] = [...Array(leading).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  let workoutDays = 0;
  let runDays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const v = days.get(keyFor(d));
    if (v?.workout) workoutDays++;
    if (v?.run) runDays++;
  }

  return (
    <Pressable style={styles.card} onPress={onOpen} accessibilityRole="button" accessibilityLabel="Open the activity calendar">
      <Text style={styles.month}>
        {MONTHS[month]} {year}
      </Text>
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
            const v = days.get(k);
            const on = !!v && (v.workout || v.run);
            return (
              <View key={di} style={styles.cell}>
                {on && (
                  <View style={styles.square}>
                    <DayCell workout={!!v?.workout} run={!!v?.run} radius={9} />
                  </View>
                )}
                {k === todayKey && <View pointerEvents="none" style={styles.todayRing} />}
                <Text style={[styles.num, on && styles.numOn]}>{d}</Text>
              </View>
            );
          })}
        </View>
      ))}
      <View style={styles.footer}>
        <View style={styles.legend}>
          <View style={[styles.dot, { backgroundColor: WORKOUT_COLOR }]} />
          <Text style={styles.legendText}>{workoutDays} workout {workoutDays === 1 ? 'day' : 'days'}</Text>
          <View style={[styles.dot, { backgroundColor: RUN_COLOR, marginLeft: 12 }]} />
          <Text style={styles.legendText}>{runDays} run {runDays === 1 ? 'day' : 'days'}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, paddingVertical: 14, paddingHorizontal: 10 },
  month: { textAlign: 'center', fontFamily: fonts.semiBold, fontSize: 14, color: colors.text, marginBottom: 10 },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 10.5, fontFamily: fonts.semiBold, color: colors.neutral500, marginBottom: 2 },
  cell: { width: `${100 / 7}%`, height: CELL, alignItems: 'center', justifyContent: 'center' },
  square: { position: 'absolute', width: SQUARE, height: SQUARE },
  todayRing: { position: 'absolute', width: CELL - 2, height: CELL - 2, borderRadius: 11, borderWidth: 1.5, borderColor: colors.text },
  num: { fontFamily: fonts.semiBold, fontSize: 12.5, color: colors.neutral600 },
  numOn: { color: '#ededef' },
  footer: { alignItems: 'center', marginTop: 8 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.neutral500 },
});
