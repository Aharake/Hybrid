import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChooseProgramSheet, programIcon } from '@/components/tracker/ChooseProgramSheet';
import { ArrangeWeekSheet } from '@/components/tracker/ArrangeSheets';
import { Bar, PrimaryButton, card } from '@/components/tracker/v2';
import { NavWorkoutIcon, TrChevLeftIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { DAY_FULL_MAP, DAY_LABELS, getTodayShort } from '@/engine/calendar';
import { startOfWeekMonday } from '@/engine/dates';
import { fmtDistance } from '@/engine/units';
import { useTrackerStore, activeRuns } from '@/store/trackerStore';
import { useProgramInfo, useProgramStore } from '@/hooks/useProgramInfo';
import { DAY_NOTES, PROGRAM_DISCLAIMER } from '@/engine/programData';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

// The week of your program, day by day: lifts, runs and rest days.
export function YourProgramScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { sessions, runSessions: allRuns, unitSystem, workout, setActiveSessionKey, startWorkout, openProgramEditor, openRunTracker } = useTrackerStore();
  const runSessions = activeRuns(allRuns);
  const program = useProgramInfo();
  const programId = useProgramStore((s) => s.meta?.id);
  const notes = (programId && DAY_NOTES[programId as keyof typeof DAY_NOTES]) || {};
  const [changeOpen, setChangeOpen] = useState(false);
  const [arrangeOpen, setArrangeOpen] = useState(false);
  const today = getTodayShort();
  const monday = startOfWeekMonday(Date.now());
  const range = `${new Date(monday).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${new Date(monday + 6 * 86_400_000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
  const todayKey = Object.keys(sessions).find((k) => sessions[k].day === DAY_FULL_MAP[today] && !sessions[k].paused) ?? null;

  const openSession = (key: string) => {
    setActiveSessionKey(key);
    navigation.navigate('SessionOverview');
  };
  const startToday = () => {
    if (todayKey) {
      if (!workout.active) {
        setActiveSessionKey(todayKey);
        startWorkout();
      }
      navigation.navigate('SessionOverview');
    } else if (runSessions[today]) {
      navigation.goBack();
      openRunTracker();
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Pressable style={styles.round} onPress={() => navigation.goBack()} accessibilityLabel="Back">
          <TrChevLeftIcon size={16} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Your program</Text>
        <Pressable
          style={styles.edit}
          onPress={() => {
            openProgramEditor();
            navigation.navigate('ProgramEditor');
          }}
        >
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[card, styles.program]}>
          <View style={styles.programTop}>
            <View style={[styles.badge, { backgroundColor: program.def ? `${program.def.accent}24` : colors.strengthTint }]}>
              {program.def ? programIcon(program.def, 20) : <NavWorkoutIcon size={20} color={colors.strength} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.overline}>Your program</Text>
              <Text style={styles.programName}>{program.name}</Text>
            </View>
            <Pressable style={styles.changeBtn} onPress={() => setChangeOpen(true)}>
              <Text style={styles.changeText}>Change</Text>
            </Pressable>
          </View>
          <Text style={styles.meta}>
            Week {program.week}
            {program.weeks ? ` of ${program.weeks}` : ''} · {program.lifts} lifts{program.runs ? ` + ${program.runs} runs` : ''}
          </Text>
          {!!program.weeks && <Bar progress={program.progress} color={program.def?.accent ?? colors.strength} />}
        </View>

        <View style={styles.weekHead}>
          <View>
            <Text style={styles.weekTitle}>
              Week {program.week}
              {program.phase ? <Text style={styles.phase}> · {program.phase}</Text> : null}
            </Text>
            <Text style={styles.meta}>
              {range}
              {program.deload ? ' · deload week: fewer sets, same weights' : ''}
            </Text>
          </View>
          <Pressable onPress={() => setArrangeOpen(true)} hitSlop={8}>
            <Text style={styles.arrange}>Arrange</Text>
          </Pressable>
        </View>

        {DAY_LABELS.map((d) => {
          const lk = Object.keys(sessions).find((k) => sessions[k].day === DAY_FULL_MAP[d]);
          const lift = lk ? sessions[lk] : null;
          const run = runSessions[d];
          const isToday = d === today;
          if (!lift && !run) {
            return (
              <View key={d} style={[styles.day, styles.dayRest, isToday && styles.dayToday]}>
                <Text style={styles.dayName}>{notes[d] ?? 'Rest day'}</Text>
                <Text style={styles.daySub}>{d} · recover</Text>
              </View>
            );
          }
          return (
            <View key={d} style={{ gap: 8 }}>
              {lift && lk && (
                <Pressable style={[card, styles.day, isToday && styles.dayToday, lift.paused && { opacity: 0.45 }]} onPress={() => openSession(lk)}>
                  <View style={[styles.dot, { backgroundColor: colors.strength }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dayName}>{lk}</Text>
                    <Text style={styles.daySub}>
                      {d.toUpperCase()} · {lift.paused ? 'switched off' : `${lift.exercises.length} exercises · ${lift.duration} min`}
                    </Text>
                  </View>
                  {isToday && <Text style={styles.todayTag}>TODAY</Text>}
                </Pressable>
              )}
              {run && (
                <View style={[card, styles.day, isToday && !lift && styles.dayToday]}>
                  <View style={[styles.dot, { backgroundColor: colors.running }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dayName}>{run.type}</Text>
                    <Text style={styles.daySub}>
                      {d.toUpperCase()} · {run.zoneTag === 'Z2' ? `${run.duration} min` : `${fmtDistance(run.distance, unitSystem)} · ${run.duration} min`}
                    </Text>
                    {!!run.zoneDetail && <Text style={styles.runDetail}>{run.zoneDetail}</Text>}
                  </View>
                  {isToday && !lift && <Text style={styles.todayTag}>TODAY</Text>}
                </View>
              )}
            </View>
          );
        })}
        {!!program.plan && <Text style={styles.disclaimer}>{PROGRAM_DISCLAIMER}</Text>}
      </ScrollView>
      {(todayKey || runSessions[today]) && (
        <View style={styles.footer}>
          <PrimaryButton label={`Start today · ${todayKey ?? runSessions[today]?.type}`} onPress={startToday} />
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
  edit: { height: 34, paddingHorizontal: 16, borderRadius: 17, backgroundColor: colors.text, justifyContent: 'center' },
  editText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.onLight },
  scroll: { padding: 16, gap: 10, paddingBottom: 40 },
  program: { padding: 16, gap: 10, borderRadius: 24 },
  programTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.muted },
  programName: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.44, color: colors.text },
  changeBtn: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: colors.raised, justifyContent: 'center' },
  changeText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  meta: { fontFamily: fonts.medium, fontSize: 13, color: colors.subtle },
  weekHead: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 10, paddingHorizontal: 4 },
  weekTitle: { fontFamily: fonts.semiBold, fontSize: 20, color: colors.text },
  phase: { fontFamily: fonts.medium, fontSize: 15, color: colors.muted },
  runDetail: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, color: colors.text2, marginTop: 4 },
  disclaimer: { fontFamily: fonts.regular, fontSize: 11.5, lineHeight: 16, color: colors.subtle, marginTop: 10, paddingHorizontal: 4 },
  arrange: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  day: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18 },
  dayRest: { borderWidth: 1, borderColor: colors.line, borderStyle: 'dashed' },
  dayToday: { borderColor: colors.text, borderWidth: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dayName: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  daySub: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 2 },
  todayTag: { fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 1.2, color: colors.strength },
  footer: { paddingHorizontal: 16, paddingBottom: 8, paddingTop: 8 },
});
