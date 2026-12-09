import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PrimaryButton } from '@/components/tracker/v2';
import { TrChevLeftIcon, TrHistoryIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useTrackerStore } from '@/store/trackerStore';
import { weightUnitLabel, weightValueAuto } from '@/engine/units';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const MIN = 60_000;
// A gap this long between the last set and "Finish" means the clock was left running.
const FORGOT_AFTER = 20 * MIN;

const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dayAndTime = (ms: number) => {
  const d = new Date(ms);
  const today = new Date().toDateString() === d.toDateString();
  return `${today ? 'Today' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock(ms)}`;
};
const length = (ms: number) => {
  const m = Math.max(0, Math.round(ms / MIN));
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;
};

export function FinishWorkoutScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { includeUnchecked } = useRoute<RouteProp<TrackerStackParamList, 'FinishWorkout'>>().params;
  const { sessions, activeSessionKey, sets, workout, lastSetAt, workoutLogs, unitSystem, finishWorkout } = useTrackerStore();

  const [openedAt] = useState(() => Date.now());
  const [name, setName] = useState(activeSessionKey);
  const [startedAt, setStartedAt] = useState(() => workout.startedAt ?? openedAt);
  const [endedAt, setEndedAt] = useState(openedAt);
  const [editing, setEditing] = useState<'start' | 'end' | null>(null);
  const [saving, setSaving] = useState(false);

  // The same sets that finishWorkout saves, for the totals at the top.
  const totals = useMemo(() => {
    let count = 0;
    let volume = 0;
    let records = 0;
    (sessions[activeSessionKey]?.exercises ?? []).forEach((ex) => {
      const saved = (sets[ex.id] || []).filter((r) => {
        const untouchedPlan = r.planned && !r.touched && !r.done;
        return r.reps > 0 && (r.done || (includeUnchecked && !untouchedPlan));
      });
      count += saved.length;
      volume += saved.reduce((n, r) => n + r.weight * r.reps, 0);
      const key = ex.name.toLowerCase();
      const best = Math.max(0, ...workoutLogs.flatMap((l) => l.sets.filter((s) => s.exerciseName.toLowerCase() === key).map((s) => s.weight)));
      if (best > 0 && saved.some((r) => r.weight > best)) records += 1;
    });
    return { count, volume, records };
  }, [sessions, activeSessionKey, sets, includeUnchecked, workoutLogs]);

  const forgot = lastSetAt && endedAt - lastSetAt > FORGOT_AFTER ? lastSetAt + 3 * MIN : null;

  // Start can't pass the finish, and the finish can't be in the future.
  const shift = (which: 'start' | 'end', minutes: number) => {
    if (which === 'start') setStartedAt((v) => Math.min(endedAt - MIN, v + minutes * MIN));
    else setEndedAt((v) => Math.max(startedAt + MIN, Math.min(Date.now(), v + minutes * MIN)));
  };

  const save = async () => {
    setSaving(true);
    const result = await finishWorkout({ includeUnchecked, name, startedAt, endedAt });
    setSaving(false);
    navigation.goBack();
    if (!result.ok) {
      Alert.alert(
        "Couldn't save this workout",
        (result.error ?? 'Check your connection and try again.') + " Your workout is saved on this device and will upload automatically the next time you're online.",
      );
    }
  };

  const timeRow = (which: 'start' | 'end', label: string, value: number) => (
    <View style={styles.rowWrap}>
      <Pressable style={styles.row} onPress={() => setEditing(editing === which ? null : which)} accessibilityRole="button">
        <Text style={styles.rowLabel}>{label}</Text>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.rowValue}>{dayAndTime(value)}</Text>
          <Text style={styles.rowHint}>{editing === which ? 'Done' : 'Tap to change'}</Text>
        </View>
      </Pressable>
      {editing === which && (
        <View style={styles.nudges}>
          {[
            ['−1 h', -60],
            ['−5 min', -5],
            ['+5 min', 5],
            ['+1 h', 60],
          ].map(([text, minutes]) => (
            <Pressable key={text} style={styles.nudge} onPress={() => shift(which, minutes as number)}>
              <Text style={styles.nudgeText}>{text}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable style={styles.back} onPress={() => navigation.goBack()} accessibilityLabel="Back to workout">
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Finish workout</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View style={styles.stats}>
          <Stat value={length(endedAt - startedAt)} label="Duration" />
          <Stat value={Math.round(Number(weightValueAuto(totals.volume, unitSystem))).toLocaleString('en-GB')} label={`${weightUnitLabel(unitSystem)} volume`} />
          <Stat value={String(totals.count)} label={totals.count === 1 ? 'set' : 'sets'} />
          <Stat value={String(totals.records)} label={totals.records === 1 ? 'PR' : 'PRs'} color={totals.records ? colors.green : undefined} />
        </View>

        {forgot !== null && (
          <View style={styles.forgot}>
            <TrHistoryIcon size={18} color={colors.text} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.forgotTitle}>Forgot to finish?</Text>
              <Text style={styles.forgotText}>
                This workout kept running for {length(endedAt - startedAt)}. Your last set was at {clock(lastSetAt as number)}.
              </Text>
            </View>
            <Pressable style={styles.forgotBtn} onPress={() => setEndedAt(Math.max(startedAt + MIN, forgot))}>
              <Text style={styles.forgotBtnText}>Use {clock(forgot)}</Text>
            </Pressable>
          </View>
        )}

        <View style={{ gap: 6 }}>
          <Text style={styles.overline}>NAME</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} maxLength={40} placeholder={activeSessionKey} placeholderTextColor={colors.neutral500} returnKeyType="done" />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.overline}>DETAILS</Text>
          <View style={styles.list}>
            {timeRow('start', 'Started', startedAt)}
            {timeRow('end', 'Finished', endedAt)}
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Duration</Text>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.rowValue}>{length(endedAt - startedAt)}</Text>
                <Text style={styles.rowHint}>Auto · from start to finish</Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {saving ? <ActivityIndicator color={colors.text} /> : <PrimaryButton height={54} label="Save workout" onPress={save} />}
      </View>
    </SafeAreaView>
  );
}

function Stat({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  scroll: { padding: 16, gap: 14 },
  stats: { flexDirection: 'row', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 6 },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 2 },
  statValue: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
  statLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  forgot: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: '#3a3a3e' },
  forgotTitle: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  forgotText: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.muted },
  forgotBtn: { height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: colors.text, justifyContent: 'center' },
  forgotBtnText: { fontFamily: fonts.bold, fontSize: 12, color: colors.onLight },
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, color: colors.muted },
  input: { height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, color: colors.text, fontFamily: fonts.semiBold, fontSize: 16, paddingHorizontal: 14 },
  list: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, overflow: 'hidden' },
  rowWrap: { borderBottomWidth: 1, borderBottomColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, paddingHorizontal: 14 },
  rowLabel: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  rowValue: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  rowHint: { fontFamily: fonts.medium, fontSize: 11, color: colors.subtle },
  nudges: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingBottom: 12 },
  nudge: { flex: 1, height: 34, borderRadius: 17, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  nudgeText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  footer: { paddingHorizontal: 16, paddingBottom: 12, paddingTop: 8, minHeight: 74, justifyContent: 'center' },
});
