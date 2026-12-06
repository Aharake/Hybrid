import React, { useEffect, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ring, card } from '@/components/tracker/v2';
import { XIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useFoodStore } from '@/store/foodStore';
import { dayKey } from '@/engine/dates';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
// "On target": within 10% of the calorie goal.
const onTarget = (kcal: number, goal: number) => goal > 0 && kcal > 0 && Math.abs(kcal - goal) <= goal * 0.1;

// The last two months of eating: each day's ring fills toward the calorie goal.
export function FoodCalendarScreen() {
  const navigation = useNavigation();
  const { summary, target, loadSummary, setDay, ensure } = useFoodStore();
  const goal = target?.kcal ?? 0;
  const now = new Date();
  const months = [new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 1)];

  useEffect(() => {
    ensure().catch(() => {});
    loadSummary(dayKey(months[0].getTime()), dayKey(Date.now())).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const thisMonth = useMemo(() => {
    const prefix = dayKey(months[1].getTime()).slice(0, 7);
    const rows = Object.values(summary).filter((r) => r.day.startsWith(prefix) && r.kcal > 0);
    return {
      logged: rows.length,
      hit: rows.filter((r) => onTarget(r.kcal, goal)).length,
      avg: rows.length ? Math.round(rows.reduce((n, r) => n + r.kcal, 0) / rows.length) : 0,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary, goal]);

  const open = (day: string) => {
    setDay(day);
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.top}>
        <Pressable style={styles.round} onPress={() => navigation.goBack()} accessibilityLabel="Close calendar">
          <XIcon size={14} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Food calendar</Text>
        <Pressable style={styles.todayBtn} onPress={() => open(dayKey(Date.now()))} accessibilityRole="button" accessibilityLabel="Jump to today">
          <Text style={styles.today}>Today</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.statRow}>
          <View style={[card, styles.stat]}>
            <Text style={styles.statNum}>
              {thisMonth.hit} <Text style={styles.statOf}>/ {thisMonth.logged} days</Text>
            </Text>
            <Text style={styles.statLbl}>On target this month</Text>
          </View>
          <View style={[card, styles.stat]}>
            <Text style={styles.statNum}>
              {thisMonth.avg.toLocaleString('en-GB')} <Text style={styles.statOf}>kcal</Text>
            </Text>
            <Text style={styles.statLbl}>Daily average</Text>
          </View>
        </View>
        <Text style={styles.hint}>Rings fill as you reach your calorie goal · tap a day to open it</Text>
        {months.map((m) => (
          <Month key={m.getMonth()} first={m} goal={goal} summary={summary} onOpen={open} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function Month({ first, goal, summary, onOpen }: { first: Date; goal: number; summary: Record<string, { kcal: number }>; onOpen: (d: string) => void }) {
  const y = first.getFullYear();
  const m = first.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const today = dayKey(Date.now());
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const key = (d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const hit = Array.from({ length: days }, (_, i) => summary[key(i + 1)]?.kcal ?? 0).filter((k) => onTarget(k, goal)).length;
  return (
    <View style={[card, styles.month]}>
      <View style={styles.monthHead}>
        <Text style={styles.monthName}>{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</Text>
        <Text style={styles.monthSub}>{hit} days on target</Text>
      </View>
      <View style={styles.week}>
        {WEEKDAYS.map((w, i) => (
          <Text key={i} style={styles.wd}>
            {w}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={styles.week}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
            if (!d) return <View key={i} style={styles.cell} />;
            const k = key(d);
            const kcal = summary[k]?.kcal ?? 0;
            const future = k > today;
            return (
              <Pressable key={i} style={styles.cell} onPress={() => !future && onOpen(k)} disabled={future}>
                <Ring size={42} stroke={3.5} progress={goal ? kcal / goal : kcal > 0 ? 1 : 0} color={onTarget(kcal, goal) ? colors.strength : colors.text} track={future ? 'transparent' : colors.line}>
                  <Text style={[styles.num, future && { color: colors.faint }, k === today && { fontFamily: fonts.bold }]}>{d}</Text>
                </Ring>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  todayBtn: { height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  today: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  statRow: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, paddingVertical: 12, paddingHorizontal: 14, gap: 2 },
  statNum: { fontFamily: fonts.bold, fontSize: 20, color: colors.text },
  statOf: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  statLbl: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  hint: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, textAlign: 'center' },
  month: { paddingVertical: 16, paddingHorizontal: 14, borderRadius: 26, gap: 4 },
  monthHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8, paddingHorizontal: 4 },
  monthName: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  monthSub: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  week: { flexDirection: 'row' },
  wd: { width: `${100 / 7}%`, textAlign: 'center', fontFamily: fonts.semiBold, fontSize: 12, color: colors.subtle, marginBottom: 4 },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 },
  num: { fontFamily: fonts.medium, fontSize: 14, color: colors.text2 },
});
