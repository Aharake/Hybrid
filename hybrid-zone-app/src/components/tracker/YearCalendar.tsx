import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { DayCell, RUN_COLOR, WORKOUT_COLOR } from './DayCell';

export interface YearDay {
  workout: boolean;
  run: boolean;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SCREEN_PAD = 20;
const CARD_PAD = 12;
const COL_GAP = 10;

const keyOf = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// The whole year on one screen: twelve small month grids, a green square for every day
// you lifted and a blue one for every day you ran, so you can see how consistent the
// year has been. Tap a month to open it. `getDay` looks a day up by its "YYYY-MM-DD" key.
export function YearCalendar({
  year,
  getDay,
  todayKey,
  onOpenMonth,
}: {
  year: number;
  getDay: (key: string) => YearDay | undefined;
  todayKey: string;
  onOpenMonth: (month: number) => void;
}) {
  const { width } = useWindowDimensions();
  const blockW = Math.floor((width - SCREEN_PAD * 2 - CARD_PAD * 2 - COL_GAP * 2) / 3);
  const slot = Math.floor(blockW / 7);
  const dot = Math.max(8, slot - 3);

  const { months, workoutDays, runDays, activeDays, bestStreak } = useMemo(() => {
    let workoutDays = 0;
    let runDays = 0;
    let activeDays = 0;
    let streak = 0;
    let bestStreak = 0;
    const months = Array.from({ length: 12 }, (_, m) => {
      const daysInMonth = new Date(year, m + 1, 0).getDate();
      const leading = (new Date(year, m, 1).getDay() + 6) % 7; // Monday-first
      let active = 0;
      const days: { d: number; v?: YearDay }[] = [];
      for (let d = 1; d <= daysInMonth; d++) {
        const v = getDay(keyOf(year, m, d));
        const on = !!v && (v.workout || v.run);
        if (v?.workout) workoutDays++;
        if (v?.run) runDays++;
        if (on) {
          active++;
          activeDays++;
          streak++;
          if (streak > bestStreak) bestStreak = streak;
        } else {
          streak = 0;
        }
        days.push({ d, v });
      }
      return { m, leading, days, active };
    });
    return { months, workoutDays, runDays, activeDays, bestStreak };
  }, [year, getDay]);

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.statsRow}>
        <Stat value={activeDays} label="active days" />
        <Stat value={workoutDays} label="workout days" color={WORKOUT_COLOR} />
        <Stat value={runDays} label="run days" color={RUN_COLOR} />
        <Stat value={bestStreak} label="best streak" />
      </View>

      <View style={styles.card}>
        <View style={styles.grid}>
          {months.map(({ m, leading, days, active }) => (
            <Pressable key={m} style={{ width: blockW }} onPress={() => onOpenMonth(m)} accessibilityRole="button" accessibilityLabel={`Open ${MONTHS[m]} ${year}`}>
              <View style={styles.monthHead}>
                <Text style={styles.monthName}>{MONTHS[m]}</Text>
                <Text style={styles.monthCount}>{active > 0 ? active : ''}</Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: slot * 7 }}>
                {Array.from({ length: leading }, (_, i) => (
                  <View key={`l${i}`} style={{ width: slot, height: slot }} />
                ))}
                {days.map(({ d, v }) => {
                  const on = !!v && (v.workout || v.run);
                  const isToday = keyOf(year, m, d) === todayKey;
                  return (
                    <View key={d} style={{ width: slot, height: slot, alignItems: 'center', justifyContent: 'center' }}>
                      <View style={{ width: dot, height: dot, borderRadius: 3, backgroundColor: on ? 'transparent' : '#1f1f23' }}>
                        {on && <DayCell workout={!!v?.workout} run={!!v?.run} radius={3} />}
                        {isToday && <View pointerEvents="none" style={[styles.todayRing, { width: dot + 4, height: dot + 4, borderRadius: 5 }]} />}
                      </View>
                    </View>
                  );
                })}
              </View>
            </Pressable>
          ))}
        </View>

        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: WORKOUT_COLOR }]} />
            <Text style={styles.legendText}>Workout</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: RUN_COLOR }]} />
            <Text style={styles.legendText}>Run</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#1f1f23' }]} />
            <Text style={styles.legendText}>Rest</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function Stat({ value, label, color }: { value: number; label: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, color ? { color } : null]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: fonts.semiBold, fontSize: 20, color: colors.text },
  statLabel: { fontFamily: fonts.regular, fontSize: 10.5, color: colors.neutral500 },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, paddingVertical: 16, paddingHorizontal: CARD_PAD },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: COL_GAP, rowGap: 18 },
  monthHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6, paddingRight: 4 },
  monthName: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  monthCount: { fontFamily: fonts.medium, fontSize: 11.5, color: colors.neutral500 },
  todayRing: { position: 'absolute', left: -2, top: -2, borderWidth: 1.5, borderColor: colors.text },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 18 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  legendDot: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontFamily: fonts.medium, fontSize: 12, color: colors.neutral600 },
});
