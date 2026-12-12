import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConfirmDeleteCard } from '@/components/tracker/ConfirmDeleteCard';
import { ReorderList } from '@/components/tracker/ReorderList';
import { NavRunIcon, NavWorkoutIcon, TrChevLeftIcon, TrChevRightIcon, TrPencilIcon, TrPlusIcon, TrTrashIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { DAY_FULL_MAP, DAY_LABELS, FULL_TO_DAY_LABEL, type DayLabel } from '@/engine/calendar';
import { isBuiltin } from '@/engine/programEngine';
import { useTrackerStore } from '@/store/trackerStore';
import { useProgramInfo, useProgramStore } from '@/hooks/useProgramInfo';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const GOAL: Record<string, string> = { hybrid: 'Hybrid', muscle_gain: 'Hypertrophy', strength: 'Strength', hyrox: 'Race prep', fat_loss: 'Fat loss', custom: 'Your own' };
const ROW_H = 84;

// Edit program: your workouts and which days they sit on. Changes apply as you make them;
// Save just closes the screen.
export function ProgramEditorScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { sessions, runSessions, workout, createCustomSession, deleteSession, reorderSessions } = useTrackerStore();
  const { meta, setMeta, update } = useProgramStore();
  const info = useProgramInfo();
  const [name, setName] = useState(info.name);
  const [confirm, setConfirm] = useState<string | null>(null);
  const asked = useRef(false);

  // A running workout is tied to the plan, and a built-in program would put deleted or
  // renamed workouts back each week: so say so before anything can be edited.
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    if (workout.active) {
      Alert.alert('Finish your workout first', 'You can edit your program once the workout in progress is saved or discarded.', [{ text: 'OK', onPress: () => navigation.goBack() }], { cancelable: false });
      return;
    }
    if (isBuiltin(meta?.id)) {
      const keep = info.name;
      Alert.alert(
        'Edit this program?',
        `Changes you make here stay. ${keep} stops following its week-by-week plan (sets, weights, deload weeks) and becomes your own program. Your history is kept.`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => navigation.goBack() },
          {
            text: 'Edit',
            onPress: () => {
              setMeta('custom');
              update({ name: keep });
            },
          },
        ],
        { cancelable: false },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const keys = Object.keys(sessions);
  const dayLifts = (d: DayLabel) => keys.filter((k) => sessions[k].day === DAY_FULL_MAP[d] && !sessions[k].paused);
  const strip = DAY_LABELS.map((d) => ({ d, lift: dayLifts(d).length > 0, run: !!runSessions[d] && !runSessions[d]?.paused }));
  const liftDays = strip.filter((x) => x.lift).length;
  const runDays = strip.filter((x) => x.run).length;
  const restDays = strip.filter((x) => !x.lift && !x.run).length;

  const commitName = () => {
    const next = name.trim();
    if (!next) {
      setName(info.name);
      return;
    }
    if (next === info.name) return;
    if (!meta) setMeta('custom');
    update({ name: next });
  };

  const addWorkout = () => {
    commitName();
    let label = 'New workout';
    for (let n = 2; sessions[label]; n += 1) label = `New workout ${n}`;
    const key = createCustomSession(label, []);
    navigation.navigate('EditWorkout', { sessionKey: key });
  };

  const items = useMemo(() => keys.map((k) => ({ id: k })), [keys.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const doomed = confirm ? sessions[confirm] : null;
  const rest = doomed ? (FULL_TO_DAY_LABEL[doomed.day] && !runSessions[FULL_TO_DAY_LABEL[doomed.day]] ? `${doomed.day} becomes a rest day. ` : '') : '';

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable
          style={styles.round}
          onPress={() => {
            commitName();
            navigation.goBack();
          }}
          accessibilityLabel="Back"
        >
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Edit program</Text>
        <Pressable
          style={styles.save}
          onPress={() => {
            commitName();
            navigation.goBack();
          }}
          accessibilityRole="button"
        >
          <Text style={styles.saveText}>Save</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text style={styles.overline}>PROGRAM NAME</Text>
        <View style={styles.nameBox}>
          <TextInput style={styles.nameInput} value={name} onChangeText={setName} onBlur={commitName} maxLength={40} returnKeyType="done" onSubmitEditing={commitName} placeholder="Name your program" placeholderTextColor={colors.neutral500} />
          <TrPencilIcon size={16} color={colors.muted} />
        </View>

        <View style={styles.facts}>
          <View style={styles.fact}>
            <Text style={styles.factLabel}>Length</Text>
            <Text style={styles.factValue}>{info.weeks ? `${info.weeks} weeks` : 'Ongoing'}</Text>
          </View>
          <View style={styles.fact}>
            <Text style={styles.factLabel}>Goal</Text>
            <Text style={styles.factValue}>{GOAL[meta?.id ?? 'custom'] ?? 'Your own'}</Text>
          </View>
        </View>

        <View style={styles.sectionHead}>
          <Text style={styles.overline}>YOUR WEEK</Text>
          <Text style={styles.counts}>
            {liftDays} {liftDays === 1 ? 'lift' : 'lifts'} · {runDays} {runDays === 1 ? 'run' : 'runs'} · {restDays} rest
          </Text>
        </View>
        <View style={styles.strip}>
          {strip.map(({ d, lift, run }) => (
            <View key={d} style={styles.stripCol}>
              <Text style={styles.stripDay}>{d[0]}</Text>
              <View style={[styles.tile, lift && styles.tileLift, !lift && run && styles.tileRun]}>
                {lift ? <NavWorkoutIcon size={18} color={colors.strength} /> : run ? <NavRunIcon size={18} color={colors.running} /> : <View style={styles.dash} />}
                {lift && run && <View style={styles.runDot} />}
              </View>
            </View>
          ))}
        </View>
        <View style={styles.note}>
          <View style={styles.noteDot} />
          <Text style={styles.noteText}>Run days come from your run program</Text>
        </View>

        <View style={styles.sectionHead}>
          <Text style={styles.overline}>WORKOUTS</Text>
          <Text style={styles.counts}>Hold to reorder</Text>
        </View>
        <ReorderList
          items={items}
          rowHeight={ROW_H}
          gap={10}
          // Only workouts that have a day trade places; one with no day has none to give.
          onReorder={(ids) => reorderSessions(ids.filter((id) => sessions[id] && sessions[id].day !== 'Unscheduled'))}
          renderItem={(item, grip) => {
            const s = sessions[item.id];
            if (!s) return null;
            const day = FULL_TO_DAY_LABEL[s.day];
            const names = s.exercises.map((e) => e.name).join(', ');
            return (
              <View style={styles.row}>
                {grip}
                <Pressable style={styles.rowBody} onPress={() => navigation.navigate('EditWorkout', { sessionKey: item.id })} accessibilityRole="button" accessibilityLabel={`Edit ${item.id}`}>
                  <View style={styles.rowTitle}>
                    <Text style={styles.rowName} numberOfLines={1}>
                      {item.id}
                    </Text>
                    <View style={[styles.dayPill, !day && styles.dayPillOff]}>
                      <Text style={[styles.dayPillText, !day && { color: colors.muted }]}>{day ?? 'No day'}</Text>
                    </View>
                  </View>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    {s.exercises.length} {s.exercises.length === 1 ? 'exercise' : 'exercises'}
                    {names ? ` · ${names}` : ''}
                  </Text>
                </Pressable>
                <Pressable style={styles.trash} onPress={() => setConfirm(item.id)} accessibilityRole="button" accessibilityLabel={`Delete ${item.id}`}>
                  <TrTrashIcon size={17} color={colors.red} />
                </Pressable>
                <Pressable style={styles.chev} onPress={() => navigation.navigate('EditWorkout', { sessionKey: item.id })} accessibilityLabel={`Edit ${item.id}`}>
                  <TrChevRightIcon size={16} color={colors.muted} />
                </Pressable>
              </View>
            );
          }}
        />

        <Pressable style={styles.add} onPress={addWorkout} accessibilityRole="button">
          <TrPlusIcon size={16} color={colors.text} />
          <Text style={styles.addText}>Add workout</Text>
        </Pressable>
      </ScrollView>

      <ConfirmDeleteCard
        visible={!!doomed}
        title={`Delete "${confirm}"?`}
        message={`${rest}Your past ${confirm} sessions stay in your history.`}
        confirmLabel="Delete workout"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) deleteSession(confirm);
          setConfirm(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  save: { height: 40, paddingHorizontal: 20, borderRadius: 20, backgroundColor: colors.text, justifyContent: 'center' },
  saveText: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.onLight },
  scroll: { padding: 16, gap: 10, paddingBottom: 40 },
  overline: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.6, color: colors.muted, marginTop: 8 },
  nameBox: { flexDirection: 'row', alignItems: 'center', height: 56, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 },
  nameInput: { flex: 1, fontFamily: fonts.semiBold, fontSize: 20, color: colors.text, padding: 0 },
  facts: { flexDirection: 'row', gap: 10 },
  fact: { flex: 1, height: 52, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 },
  factLabel: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  factValue: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.text },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  counts: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 8 },
  strip: { flexDirection: 'row', gap: 6 },
  stripCol: { flex: 1, alignItems: 'center', gap: 6 },
  stripDay: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.muted },
  tile: { width: '100%', height: 46, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  tileLift: { backgroundColor: 'rgba(34,197,94,0.12)', borderColor: 'rgba(34,197,94,0.45)' },
  tileRun: { backgroundColor: 'rgba(59,130,246,0.14)', borderColor: 'rgba(59,130,246,0.18)' },
  dash: { width: 14, height: 2, borderRadius: 1, backgroundColor: colors.neutral500 },
  runDot: { position: 'absolute', top: 5, right: 5, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.running },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.running },
  noteText: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 12, paddingRight: 12, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  rowBody: { flex: 1, gap: 4, paddingLeft: 4 },
  rowTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowName: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 20, color: colors.text },
  dayPill: { height: 24, paddingHorizontal: 10, borderRadius: 12, backgroundColor: 'rgba(34,197,94,0.16)', justifyContent: 'center' },
  dayPillOff: { backgroundColor: colors.raised },
  dayPillText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.green },
  rowSub: { fontFamily: fonts.regular, fontSize: 14, color: colors.muted },
  trash: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(248,113,113,0.14)', alignItems: 'center', justifyContent: 'center' },
  chev: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  add: { height: 60, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.neutral400, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 2 },
  addText: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
});
