import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TrackerTabBar } from '@/components/tracker/TrackerTabBar';
import { TrChartIcon, TrChevLeftIcon } from '@/icons';
import { colors, fonts, radius, typography } from '@/theme/trackerTokens';
import { useTrackerStore } from '@/store/trackerStore';
import { computeProgress, type ProgressRange } from '@/engine/progress';
import { fmtWeight } from '@/engine/units';
import { shortDate } from '@/engine/dates';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const RANGES: { label: string; value: ProgressRange }[] = [
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
  { label: '1 year', value: 365 },
  { label: 'All time', value: null },
];

const pctText = (pct: number) => `${pct > 0 ? '+' : ''}${pct}%`;
const pctColor = (pct: number) => (pct > 0 ? colors.green : pct < 0 ? colors.red : colors.neutral500);

// How much stronger you are than the first time you logged each lift. Compares
// the first and latest workout for every exercise done at least twice.
export function ProgressScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { workoutLogs, unitSystem } = useTrackerStore();
  const [range, setRange] = useState<ProgressRange>(90);

  const summary = useMemo(() => computeProgress(workoutLogs, range), [workoutLogs, range]);
  const maxAbs = Math.max(10, ...summary.exercises.map((e) => Math.abs(e.pct)));

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.topRow}>
        <Pressable style={styles.iconBtnRound} onPress={() => navigation.goBack()}>
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Progress</Text>
        <Pressable style={styles.iconBtnRound} onPress={() => navigation.navigate('AnalyticsHub')} accessibilityRole="button" accessibilityLabel="Search exercises">
          <TrChartIcon size={15} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.chips}>
          {RANGES.map((r) => {
            const active = r.value === range;
            return (
              <Pressable key={r.label} style={[styles.chip, active && styles.chipActive]} onPress={() => setRange(r.value)}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{r.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {summary.avgPct === null ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Not enough data yet</Text>
            <Text style={styles.emptyText}>
              Log the same exercise with weights in two or more workouts{range ? ' in this period' : ''} and your progress shows up here.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.hero}>
              <Text style={styles.heroKicker}>AVERAGE STRENGTH CHANGE</Text>
              <Text style={[styles.heroValue, { color: pctColor(summary.avgPct) }]}>{pctText(summary.avgPct)}</Text>
              <Text style={styles.heroSub}>
                {summary.improved} of {summary.exercises.length} exercises improved
                {summary.held ? ` · ${summary.held} held` : ''}
                {summary.down ? ` · ${summary.down} down` : ''}
              </Text>
              <Text style={styles.heroFoot}>{summary.workouts} workouts logged</Text>
            </View>

            <Text style={typography.sectionTitle}>By exercise</Text>
            <View style={{ gap: 8 }}>
              {summary.exercises.map((e) => (
                <View key={e.name} style={styles.row}>
                  <View style={styles.rowHead}>
                    <Text style={styles.rowName} numberOfLines={1}>
                      {e.name}
                    </Text>
                    <Text style={[styles.rowPct, { color: pctColor(e.pct) }]}>{pctText(e.pct)}</Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${Math.max(4, (Math.abs(e.pct) / maxAbs) * 100)}%`, backgroundColor: pctColor(e.pct) }]} />
                  </View>
                  <Text style={styles.rowSub}>
                    {fmtWeight(e.firstTop, unitSystem, 1)} on {shortDate(e.firstDate)} → {fmtWeight(e.lastTop, unitSystem, 1)} on {shortDate(e.lastDate)} · {e.sessions} workouts
                  </Text>
                </View>
              ))}
            </View>
            <Text style={styles.note}>Change is measured on your best set's estimated one-rep max, so extra reps at the same weight count as progress.</Text>
          </>
        )}
      </ScrollView>
      <TrackerTabBar active="StrengthTab" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 18 },
  iconBtnRound: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  scroll: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 24, gap: 16 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  chipActive: { backgroundColor: colors.secondary },
  chipText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.neutral500 },
  chipTextActive: { color: colors.bg },
  hero: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, padding: 20, alignItems: 'center', gap: 4 },
  heroKicker: { fontFamily: fonts.semiBold, fontSize: 10.5, letterSpacing: 1, color: colors.neutral500 },
  heroValue: { fontFamily: fonts.semiBold, fontSize: 48 },
  heroSub: { fontFamily: fonts.medium, fontSize: 13, color: colors.text, textAlign: 'center' },
  heroFoot: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.neutral500, marginTop: 2 },
  row: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 14, gap: 8 },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  rowName: { flex: 1, fontFamily: fonts.medium, fontSize: 14.5, color: colors.text },
  rowPct: { fontFamily: fonts.semiBold, fontSize: 15 },
  track: { height: 5, borderRadius: 3, backgroundColor: colors.bg, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
  rowSub: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.neutral500 },
  note: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.neutral500, textAlign: 'center', paddingHorizontal: 8 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 60, paddingHorizontal: 16 },
  emptyTitle: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  emptyText: { fontFamily: fonts.regular, fontSize: 13, color: colors.neutral500, textAlign: 'center' },
});
