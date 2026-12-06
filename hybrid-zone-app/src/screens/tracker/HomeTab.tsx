import React, { useEffect, useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DayArc, currentAbsDay, selectAbsDay } from '@/components/tracker/DayArc';
import { TrackerTabBar } from '@/components/tracker/TrackerTabBar';
import { MetricDetailSheet } from '@/components/tracker/MetricDetailSheet';
import { StatBlock } from '@/components/tracker/StatBlock';
import { CalendarPanel } from '@/screens/tracker/ActivityCalendarScreen';
import { Segmented, TintIcon, card } from '@/components/tracker/v2';
import { NavRunIcon, NavWorkoutIcon, TrChevRightIcon, TrPlayIcon, TrPlusIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { DAY_FULL_MAP, DAY_LABELS, FULL_TO_DAY_LABEL, type DayLabel } from '@/engine/calendar';
import { useTrackerStore, activeSessions, activeRuns } from '@/store/trackerStore';
import { useAuthStore } from '@/store/authStore';
import { useFoodStore } from '@/store/foodStore';
import { useHealthStore } from '@/store/healthStore';
import { useHomeStore } from '@/store/homeStore';
import { useHomeStatsData } from '@/hooks/useHomeStats';
import { buildExerciseHistory } from '@/engine/exerciseHistory';
import { dayKey } from '@/engine/dates';
import { activityWhen, type ActivityItem } from '@/engine/records';
import { fmtDistance, type UnitSystem } from '@/engine/units';
import { useProgramInfo } from '@/hooks/useProgramInfo';
import { useRunProgramInfo } from '@/hooks/useRunProgram';
import { liftTarget } from '@/engine/programEngine';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

export function HomeTab() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const user = useAuthStore((s) => s.user);
  const openAddSession = useTrackerStore((s) => s.openAddSession);
  useRunProgramInfo(); // lays each new week of a run program into the schedule
  const { homeView, setHomeView, load } = useHomeStore();
  const firstName = (user?.name?.trim() || user?.email?.split('@')[0] || '').split(' ')[0];
  const initial = (firstName || 'H').charAt(0).toUpperCase();

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.welcome}>Welcome back,</Text>
            {!!firstName && (
              <Text style={styles.name} numberOfLines={1}>
                {firstName}
              </Text>
            )}
          </View>
          {/* Start a workout or run, or log one you did without the app. */}
          <Pressable style={styles.roundBtn} onPress={openAddSession} accessibilityRole="button" accessibilityLabel="Start or log an activity">
            <TrPlusIcon size={18} color={colors.text} />
          </Pressable>
          <Pressable style={[styles.roundBtn, styles.accountBtn]} onPress={() => navigation.navigate('AccountTab')} accessibilityRole="button" accessibilityLabel="Account">
            <Text style={styles.accountInitial}>{initial}</Text>
          </Pressable>
        </View>

        {homeView !== 'calendar' && <DayArc />}

        <Segmented
          options={[
            { id: 'today', label: 'Today' },
            { id: 'stats', label: 'Stats' },
            { id: 'calendar', label: 'Calendar' },
          ]}
          value={homeView}
          onChange={setHomeView}
        />

        {homeView === 'today' && <TodayView />}
        {homeView === 'stats' && <StatsView />}
        {homeView === 'calendar' && <CalendarPanel embedded />}
      </ScrollView>
      <TrackerTabBar active="HomeTab" />
      <MetricDetailSheet />
    </SafeAreaView>
  );
}

/* --------------------------------------------------------------------- Today */

function TodayView() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { sessions, runSessions: allRuns, viewDay, isViewingToday, activities, workoutLogs, unitSystem, workout, activeSessionKey, setActiveSessionKey, startWorkout, openRunTracker, openAddSession, getActivityRoute, openActivityDetail } =
    useTrackerStore();
  const runSessions = useMemo(() => activeRuns(allRuns), [allRuns]);
  const steps = useHealthStore((s) => s.snapshot?.steps ?? null);
  const { target, totalsFor, ensure } = useFoodStore();
  const stepGoal = useTrackerStore((s) => s.weeklyGoal.stepGoal) || 10_000;
  const program = useProgramInfo();

  useEffect(() => {
    ensure().catch(() => {});
  }, [ensure]);

  const live = activeSessions(sessions);
  const viewFull = DAY_FULL_MAP[viewDay];
  const liftKey = Object.keys(live).find((k) => live[k].day === viewFull) ?? null;
  const run = runSessions[viewDay] ?? null;
  const today = isViewingToday();
  const dayWord = today ? 'Today' : viewFull;

  // Sessions this week: logged workouts + runs since Monday, against the plan.
  const planned = Object.keys(live).length + Object.keys(runSessions).length;
  const weekStart = (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getTime();
  })();
  const doneWeek = activities.filter((a) => (a.type === 'strength' || a.type === 'running') && a.date >= weekStart).length;
  // One bar per session this week: green lift, blue run, grey still to do.
  const doneKinds = activities.filter((a) => (a.type === 'strength' || a.type === 'running') && a.date >= weekStart).map((a) => (a.type === 'running' ? colors.running : colors.strength));
  const segs = [...doneKinds, ...Array.from({ length: Math.max(0, planned - doneKinds.length) }, () => colors.track)].slice(0, 10);
  const logged = activities.filter((a) => a.type === 'strength' || a.type === 'running').length;
  const eaten = totalsFor(dayKey(Date.now())).kcal;

  // Week / day of the program: which scheduled session of this week the viewed day is.
  const scheduleDays = useMemo(() => {
    const set = new Set<DayLabel>();
    Object.values(live).forEach((s) => {
      const l = FULL_TO_DAY_LABEL[s.day];
      if (l) set.add(l);
    });
    Object.keys(runSessions).forEach((d) => set.add(d as DayLabel));
    return DAY_LABELS.filter((d) => set.has(d));
  }, [live, runSessions]);
  const dayNum = scheduleDays.indexOf(viewDay) + 1;

  const upNext = useMemo(() => {
    const start = DAY_LABELS.indexOf(viewDay);
    for (let i = 1; i <= 7; i++) {
      const d = DAY_LABELS[(start + i) % 7];
      const lk = Object.keys(live).find((k) => live[k].day === DAY_FULL_MAP[d]);
      const r = runSessions[d];
      if (lk || r) {
        const when = i === 1 ? 'Tomorrow' : DAY_FULL_MAP[d];
        const what = lk ? `${lk} · ${live[lk].exercises.length} exercises` : `${r!.type} · ${fmtDistance(r!.distance, unitSystem)}`;
        return { when, what, ahead: i, run: !lk };
      }
    }
    return null;
  }, [viewDay, live, runSessions, unitSystem]);

  const start = () => {
    if (!liftKey) return;
    if (!(workout.active && activeSessionKey === liftKey)) {
      setActiveSessionKey(liftKey);
      if (!workout.active && today) startWorkout();
    }
    navigation.navigate('SessionOverview');
  };

  const sess = liftKey ? live[liftKey] : null;
  const repsFor = (name: string) => buildExerciseHistory(name, workoutLogs, 1)[0]?.sets[0]?.reps ?? 8;

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.big}>
        <Text style={styles.bigNum}>
          {doneWeek}
          <Text style={styles.bigOf}>/{planned}</Text>
        </Text>
        <Text style={styles.bigSub}>{planned ? `Sessions this week · ${doneWeek >= planned ? 'all done' : `${planned - doneWeek} to go`}` : 'Set up your program on the Workout tab'}</Text>
        {segs.length > 0 && (
          <View style={styles.segs}>
            {segs.map((c, i) => (
              <View key={i} style={[styles.seg, { backgroundColor: c }]} />
            ))}
          </View>
        )}
      </View>

      <View style={styles.tiles}>
        <Pressable style={[card, styles.tile]} onPress={() => navigation.reset({ index: 0, routes: [{ name: 'FoodTab' }] })}>
          <View style={styles.tileHead}>
            <View style={[styles.tileDot, { backgroundColor: colors.protein }]} />
            <Text style={styles.tileLbl}>{target ? 'Calories left' : 'Calories'}</Text>
          </View>
          <Text style={styles.tileVal}>{target ? fmt(Math.max(0, target.kcal - eaten)) : fmt(eaten)}</Text>
          <Text style={styles.tileSub}>{target ? `of ${fmt(target.kcal)} kcal` : 'eaten today'}</Text>
        </Pressable>
        <View style={[card, styles.tile]}>
          <View style={styles.tileHead}>
            <View style={[styles.tileDot, { backgroundColor: colors.text }]} />
            <Text style={styles.tileLbl}>Steps</Text>
          </View>
          <Text style={styles.tileVal}>{steps != null ? fmt(steps) : '—'}</Text>
          <Text style={styles.tileSub}>of {fmt(stepGoal)}</Text>
        </View>
        <View style={[card, styles.tile]}>
          <View style={styles.tileHead}>
            <View style={[styles.tileDot, { backgroundColor: colors.strength }]} />
            <Text style={styles.tileLbl}>Logged</Text>
          </View>
          <Text style={styles.tileVal}>{fmt(logged)}</Text>
          <Text style={styles.tileSub}>Total workouts</Text>
        </View>
      </View>

      {/* Today's workout — the one light card on the screen */}
      {sess && liftKey ? (
        <View style={styles.todayCard}>
          <View style={styles.todayTop}>
            <View style={styles.todayBadge}>
              <View style={styles.todayDot} />
              <Text style={styles.todayBadgeText}>{today ? "TODAY'S WORKOUT" : viewFull.toUpperCase()}</Text>
            </View>
            {dayNum > 0 && (
              <Text style={styles.todayWeek}>
                Week {program.week} · Day {dayNum}
              </Text>
            )}
          </View>
          <Text style={styles.todayTitle}>{liftKey}</Text>
          <Text style={styles.todayMeta}>
            {sess.exercises.length} exercises · {sess.duration} min · ~{fmt(sess.duration * 7.6)} kcal
          </Text>
          <View style={styles.todayList}>
            {sess.exercises.slice(0, 2).map((ex, i) => (
              <View key={ex.id} style={[styles.todayRow, styles.todayDivider]}>
                <View style={styles.todayNum}>
                  <Text style={styles.todayNumText}>{i + 1}</Text>
                </View>
                <Text style={styles.todayEx} numberOfLines={1}>
                  {ex.name}
                </Text>
                <Text style={styles.todaySets}>
                  {(() => {
                    const t = liftTarget(program.plan, liftKey, ex.name);
                    return t ? `${t.sets} × ${t.reps}` : `${ex.sets} × ${repsFor(ex.name)}`;
                  })()}
                </Text>
              </View>
            ))}
            {sess.exercises.length > 2 && (
              <View style={styles.todayRow}>
                <View style={styles.todayNum}>
                  <Text style={styles.todayNumText}>+{sess.exercises.length - 2}</Text>
                </View>
                <Text style={[styles.todayEx, { color: colors.subtle }]} numberOfLines={1}>
                  {sess.exercises
                    .slice(2)
                    .map((e) => e.name)
                    .join(', ')}
                </Text>
              </View>
            )}
          </View>
          <Pressable style={styles.todayBtn} onPress={start} accessibilityRole="button">
            <TrPlayIcon size={14} color={colors.text} />
            <Text style={styles.todayBtnText}>{workout.active && activeSessionKey === liftKey ? 'Resume workout' : today ? 'Start workout' : 'View workout'}</Text>
          </Pressable>
        </View>
      ) : run ? (
        <View style={styles.todayCard}>
          <View style={styles.todayBadge}>
            <View style={[styles.todayDot, { backgroundColor: colors.running }]} />
            <Text style={styles.todayBadgeText}>{today ? "TODAY'S RUN" : viewFull.toUpperCase()}</Text>
          </View>
          <Text style={styles.todayTitle}>{run.type}</Text>
          <Text style={styles.todayMeta}>
            {fmtDistance(run.distance, unitSystem)} · {run.duration} min · {run.pace}
          </Text>
          {today && (
            <Pressable style={styles.todayBtn} onPress={openRunTracker} accessibilityRole="button">
              <TrPlayIcon size={14} color={colors.text} />
              <Text style={styles.todayBtnText}>Start run</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View style={styles.todayCard}>
          <View style={styles.todayTop}>
            <View style={styles.todayBadge}>
              <View style={[styles.todayDot, { backgroundColor: colors.sleep }]} />
              <Text style={styles.todayBadgeText}>REST DAY</Text>
            </View>
            <Pressable style={styles.trainAnyway} onPress={() => navigation.navigate('CustomWorkout')} accessibilityRole="button">
              <TrPlusIcon size={11} color={colors.onLight} />
              <Text style={styles.trainAnywayText}>Train anyway</Text>
            </Pressable>
          </View>
          <Text style={styles.todayTitle}>{today ? 'Recover today' : `${dayWord} · rest`}</Text>
          <View style={styles.restChips}>
            {['Mobility 15m', 'Walk 30m', 'Sleep 8h'].map((c) => (
              <View key={c} style={styles.restChip}>
                <Text style={styles.restChipText}>{c}</Text>
              </View>
            ))}
          </View>
          <Pressable style={[styles.todayBtn, { height: 44, borderRadius: 22, marginTop: 4 }]} onPress={openAddSession} accessibilityRole="button">
            <TrPlayIcon size={13} color={colors.text} />
            <Text style={[styles.todayBtnText, { fontSize: 15 }]}>Log mobility</Text>
          </Pressable>
        </View>
      )}

      {upNext && (
        <Pressable style={[card, styles.nextRow]} onPress={() => selectAbsDay(currentAbsDay() + upNext.ahead)} accessibilityRole="button">
          <TintIcon tint={upNext.run ? colors.runTint : colors.strengthTint}>
            {upNext.run ? <NavRunIcon size={18} color={colors.running} /> : <NavWorkoutIcon size={18} color={colors.strength} />}
          </TintIcon>
          <View style={{ flex: 1 }}>
            <Text style={styles.nextWhen}>Up next · {upNext.when}</Text>
            <Text style={styles.nextWhat} numberOfLines={1}>
              {upNext.what}
            </Text>
          </View>
          <TrChevRightIcon size={14} color={colors.faint} />
        </Pressable>
      )}

      <View style={styles.sectionHead}>
        <Text style={styles.section}>Recent</Text>
        <Text style={styles.seeAll} onPress={() => navigation.navigate('AllActivities')}>
          See all
        </Text>
      </View>
      {activities.length === 0 ? (
        <Text style={styles.empty}>Your workouts and runs will show up here.</Text>
      ) : (
        <View style={[card, styles.recentCard]}>
          {activities.slice(0, 3).map((a, i) => (
            <RecentRow
              key={i}
              first={i === 0}
              a={a}
              unitSystem={unitSystem}
              onPress={() => {
                const route = getActivityRoute(a);
                if (!route) return;
                openActivityDetail(activities.indexOf(a));
                navigation.navigate(route);
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function RecentRow({ a, unitSystem, onPress, first }: { a: ActivityItem; unitSystem: UnitSystem; onPress: () => void; first?: boolean }) {
  const lift = a.type === 'strength';
  const mins = lift ? a.strengthStats?.duration ?? null : a.runStats?.duration ?? a.otherStats?.duration ?? null;
  const volume = lift ? (a.strengthStats?.exercises ?? []).reduce((n, e) => n + e.sets.reduce((m, s) => m + s.weight * s.reps, 0), 0) : 0;
  const value = lift ? (volume > 0 ? `${fmt(volume)}` : '') : a.runStats ? fmtDistance(a.runStats.distance, unitSystem).replace(/ (km|mi)$/, '') : '';
  const unit = lift ? (volume > 0 ? ' kg' : '') : a.runStats ? (unitSystem === 'imperial' ? ' mi' : ' km') : '';
  return (
    <Pressable style={[styles.recent, !first && styles.recentDivider]} onPress={onPress}>
      <TintIcon tint={lift ? colors.strengthTint : colors.runTint}>{lift ? <NavWorkoutIcon size={18} color={colors.strength} /> : <NavRunIcon size={18} color={colors.running} />}</TintIcon>
      <View style={{ flex: 1 }}>
        <Text style={styles.recentTitle} numberOfLines={1}>
          {a.title.replace(/ Workout$/i, '')}
        </Text>
        <Text style={styles.recentSub}>
          {activityWhen(a)}
          {mins ? ` · ${Math.round(mins)} min` : ''}
        </Text>
      </View>
      {!!value && (
        <Text style={styles.recentVal}>
          {value}
          <Text style={styles.recentUnit}>{unit}</Text>
        </Text>
      )}
      <TrChevRightIcon size={14} color={colors.faint} />
    </Pressable>
  );
}

/* --------------------------------------------------------------------- Stats */

function StatsView() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { layout, range, setRange, openDetail } = useHomeStore();
  const unitSystem = useTrackerStore((s) => s.unitSystem);
  const data = useHomeStatsData();
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.statsHead}>
        <Segmented
          style={{ flex: 1 }}
          options={[
            { id: 'week', label: 'Week' },
            { id: 'month', label: 'Month' },
            { id: 'year', label: 'Year' },
          ]}
          value={range}
          onChange={setRange}
        />
        <Pressable style={styles.editBtn} onPress={() => navigation.navigate('StatsEdit')} accessibilityRole="button">
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      </View>
      <Text style={styles.hint}>Tap a block with history to see it day by day</Text>
      <View style={styles.blocks}>
        {layout.map((b) => {
          const metric = (
            {
              volume: 'volume',
              calories: 'calories',
              protein: 'protein',
              water: 'water',
            } as const
          )[b.id as 'volume' | 'calories' | 'protein' | 'water'];
          return (
            <StatBlock
              key={b.id}
              id={b.id}
              size={b.size}
              data={data}
              range={range}
              unitSystem={unitSystem}
              onPress={
                metric
                  ? () => {
                      openDetail(metric);
                      navigation.navigate('BlockDetail');
                    }
                  : undefined
              }
            />
          );
        })}
        {layout.length === 0 && <Text style={styles.empty}>All blocks are hidden. Tap Edit to add some back.</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  welcome: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  name: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: -0.44, color: colors.text, marginTop: 2 },
  roundBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  accountBtn: { borderWidth: 1, borderColor: colors.line },
  accountInitial: { fontFamily: fonts.semiBold, fontSize: 17, color: colors.text },
  big: { alignItems: 'center', gap: 10, marginTop: 2 },
  bigNum: { fontFamily: fonts.semiBold, fontSize: 88, letterSpacing: -4, lineHeight: 92, color: colors.text },
  bigOf: { color: colors.faint },
  bigSub: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  segs: { width: 200, flexDirection: 'row', gap: 5 },
  seg: { flex: 1, height: 8, borderRadius: 4 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  tileDot: { width: 6, height: 6, borderRadius: 3 },
  cardTitle: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  cardSub: { fontFamily: fonts.regular, fontSize: 13, color: colors.subtle, marginTop: 2 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, padding: 12, gap: 2 },
  tileLbl: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  tileVal: { fontFamily: fonts.bold, fontSize: 20, letterSpacing: -0.5, color: colors.text },
  tileSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.subtle },
  todayCard: { backgroundColor: colors.todayCard, borderRadius: 26, padding: 18, gap: 6 },
  todayTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  todayBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.todayDivider, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10 },
  todayDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: colors.strength },
  todayBadgeText: { fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 1.3, color: colors.onLight },
  todayWeek: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.subtle },
  todayTitle: { fontFamily: fonts.bold, fontSize: 28, letterSpacing: -0.84, color: colors.onLight, marginTop: 6 },
  todayMeta: { fontFamily: fonts.medium, fontSize: 13, color: colors.subtle },
  todayList: { marginTop: 8 },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  todayDivider: { borderBottomWidth: 1, borderBottomColor: colors.todayDivider },
  todayNum: { minWidth: 28, height: 28, paddingHorizontal: 4, borderRadius: 14, backgroundColor: colors.todayNum, alignItems: 'center', justifyContent: 'center' },
  todayNumText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.ghost },
  todayEx: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15, color: colors.onLight },
  todaySets: { fontFamily: fonts.medium, fontSize: 14, color: colors.subtle },
  todayBtn: { marginTop: 10, height: 52, borderRadius: 26, backgroundColor: colors.onLight, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  todayBtnText: { fontFamily: fonts.semiBold, fontSize: 16, color: colors.text },
  trainAnyway: { height: 28, paddingHorizontal: 11, borderRadius: 14, borderWidth: 1, borderColor: '#BDBDC2', flexDirection: 'row', alignItems: 'center', gap: 5 },
  trainAnywayText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.onLight },
  restChips: { flexDirection: 'row', gap: 6, marginTop: 6 },
  restChip: { height: 30, paddingHorizontal: 11, borderRadius: 15, backgroundColor: '#E0E0E4', justifyContent: 'center' },
  restChipText: { fontFamily: fonts.semiBold, fontSize: 12, color: colors.onLight },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 20 },
  nextWhen: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  nextWhat: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text, marginTop: 1 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 8, paddingHorizontal: 4 },
  section: { fontFamily: fonts.semiBold, fontSize: 20, color: colors.text },
  seeAll: { fontFamily: fonts.medium, fontSize: 14, color: colors.muted },
  empty: { fontFamily: fonts.regular, fontSize: 13, color: colors.subtle, paddingHorizontal: 4 },
  recentCard: { borderRadius: 22, paddingHorizontal: 16, paddingVertical: 4 },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  recentDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  recentTitle: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  recentSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 2 },
  recentVal: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  recentUnit: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  statsHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  editBtn: { height: 34, paddingHorizontal: 16, borderRadius: 17, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  editText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.onLight },
  hint: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, paddingHorizontal: 4, marginTop: -4 },
  blocks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
});

