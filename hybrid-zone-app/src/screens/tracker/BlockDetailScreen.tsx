import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Overline, Segmented, card } from '@/components/tracker/v2';
import { TrChevLeftIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useHomeStore } from '@/store/homeStore';
import { useHomeStatsData } from '@/hooks/useHomeStats';
import { detailSeries, type DetailRange } from '@/engine/homeStats';
import { dayKey } from '@/engine/dates';

const META = {
  volume: { title: 'Training volume', unit: 'kg', color: colors.strength, target: () => 0 },
  calories: { title: 'Calories', unit: 'kcal', color: colors.text, target: (t: { kcal: number } | null) => t?.kcal ?? 0 },
  protein: { title: 'Protein', unit: 'g', color: colors.protein, target: (t: { protein: number } | null) => t?.protein ?? 0 },
  water: { title: 'Water', unit: 'ml', color: colors.water, target: (t: { waterMl: number } | null) => t?.waterMl ?? 0 },
} as const;

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

// A stats block's history: daily average, a chart, how often you hit the target, every day.
export function BlockDetailScreen() {
  const navigation = useNavigation();
  const metric = useHomeStore((s) => s.detail) ?? 'calories';
  const data = useHomeStatsData();
  const [range, setRange] = useState<DetailRange>('W');
  const meta = META[metric];
  const target = meta.target(data.foodTarget as never);
  const { points, days } = useMemo(() => detailSeries(data, metric, range), [data, metric, range]);
  const avg = days.length ? days.reduce((n, d) => n + d.value, 0) / days.length : 0;
  const max = Math.max(1, target, ...points.map((p) => p.value));
  const highest = days.reduce<{ day: string; value: number } | null>((b, d) => (!b || d.value > b.value ? d : b), null);
  const hit = target ? days.filter((d) => (metric === 'calories' ? Math.abs(d.value - target) <= target * 0.1 : d.value >= target)).length : null;
  const today = dayKey(Date.now());
  const dayName = (k: string) => {
    const [y, m, d] = k.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.top}>
        <Pressable style={styles.back} onPress={() => navigation.goBack()} accessibilityLabel="Back">
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>{meta.title}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Segmented
          options={[
            { id: 'W', label: 'W' },
            { id: 'M', label: 'M' },
            { id: '6M', label: '6M' },
            { id: 'Y', label: 'Y' },
          ]}
          value={range}
          onChange={setRange}
        />
        <View style={[card, styles.hero]}>
          <Overline>Daily average</Overline>
          <Text style={styles.big}>
            {fmt(avg)} <Text style={styles.unit}>{meta.unit}</Text>
          </Text>
          <View style={styles.chart}>
            {target > 0 && <View style={[styles.targetLine, { bottom: 16 + (target / max) * 110 }]} />}
            {points.map((p, i) => (
              <View key={i} style={styles.col}>
                <View style={styles.colBar}>
                  <View style={{ height: `${(p.value / max) * 100}%`, backgroundColor: p.day === today ? meta.color : `${meta.color}`, opacity: p.day === today ? 1 : 0.75, borderRadius: 3, minHeight: p.value ? 3 : 0 }} />
                </View>
                <Text style={styles.colLbl}>{p.label}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.statRow}>
          {hit !== null && (
            <View style={[card, styles.stat]}>
              <Text style={styles.statNum}>
                {hit}/{days.length}
              </Text>
              <Text style={styles.statLbl}>On target</Text>
            </View>
          )}
          {highest && (
            <View style={[card, styles.stat]}>
              <Text style={styles.statNum}>{fmt(highest.value)}</Text>
              <Text style={styles.statLbl}>Highest · {dayName(highest.day).split(' ')[0]}</Text>
            </View>
          )}
        </View>
        <Overline style={{ marginTop: 6 }}>Every day</Overline>
        {days.length === 0 && <Text style={styles.empty}>Nothing logged in this period.</Text>}
        {days.slice(0, 60).map((d) => (
          <View key={d.day} style={[card, styles.dayRow]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.dayName}>{dayName(d.day)}</Text>
              {target > 0 && (
                <Text style={styles.dayStatus}>
                  {d.day === today ? 'In progress' : metric === 'calories' ? (Math.abs(d.value - target) <= target * 0.1 ? 'On target' : d.value > target ? `Over by ${fmt(d.value - target)}` : `Under by ${fmt(target - d.value)}`) : d.value >= target ? 'Goal reached' : `${fmt(target - d.value)} short`}
                </Text>
              )}
            </View>
            <Text style={styles.dayVal}>
              {fmt(d.value)} <Text style={styles.unit}>{meta.unit}</Text>
            </Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  hero: { padding: 16, gap: 4, borderRadius: 24 },
  big: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: -1, color: colors.text },
  unit: { fontFamily: fonts.medium, fontSize: 13, letterSpacing: 0, color: colors.muted },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 140, gap: 3, marginTop: 10 },
  col: { flex: 1, alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' },
  colBar: { width: '72%', height: 110, justifyContent: 'flex-end' },
  colLbl: { fontFamily: fonts.medium, fontSize: 10, color: colors.subtle, height: 12 },
  targetLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.faint },
  statRow: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, padding: 14 },
  statNum: { fontFamily: fonts.bold, fontSize: 22, color: colors.text },
  statLbl: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 2 },
  empty: { fontFamily: fonts.regular, fontSize: 13, color: colors.subtle },
  dayRow: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 18 },
  dayName: { fontFamily: fonts.semiBold, fontSize: 14.5, color: colors.text },
  dayStatus: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 2 },
  dayVal: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
});
