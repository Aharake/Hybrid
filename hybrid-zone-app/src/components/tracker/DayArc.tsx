import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/theme/trackerTokens';
import { DAY_LABELS, FULL_TO_DAY_LABEL, getTodayShort, type DayLabel } from '@/engine/calendar';
import { startOfWeekMonday } from '@/engine/dates';
import { useTrackerStore, activeSessions, activeRuns } from '@/store/trackerStore';

// The day picker on Home: the chosen day sits low and large in the middle, the days either
// side curve up and fade. Tap a day or swipe sideways to move through the weeks.
const REF_W = 358;
const COL = 60;
// How a day looks at each place along the arc, counted from the chosen day (0). The scale
// stands in for the bigger type of the chosen day so it can be animated.
const SLOTS = [
  { rel: -3, dx: -205, top: 26, opacity: 0, scale: 1 },
  { rel: -2, dx: -145, top: 34, opacity: 0.35, scale: 1 },
  { rel: -1, dx: -69, top: 50, opacity: 0.6, scale: 1 },
  { rel: 0, dx: 0, top: 62, opacity: 1, scale: 1.16 },
  { rel: 1, dx: 69, top: 50, opacity: 0.6, scale: 1 },
  { rel: 2, dx: 145, top: 34, opacity: 0.35, scale: 1 },
  { rel: 3, dx: 205, top: 26, opacity: 0, scale: 1 },
];
const RELS = [3, 2, 1, 0, -1, -2, -3]; // the order the animation maps run in (days to the right of the chosen one first)
const slotAt = (rel: number) => SLOTS[Math.max(-3, Math.min(3, rel)) + 3];

// Days counted from this week's Monday: 0 = Monday, 7 = next Monday, -1 = last Sunday.
function absOf(weekOffset: number, label: DayLabel): number {
  return weekOffset * 7 + DAY_LABELS.indexOf(label);
}

export function selectAbsDay(abs: number): void {
  const weekOffset = Math.floor(abs / 7);
  useTrackerStore.getState().selectDay(weekOffset, DAY_LABELS[((abs % 7) + 7) % 7]);
}

export function currentAbsDay(): number {
  const s = useTrackerStore.getState();
  return absOf(s.viewWeekOffset, s.viewDay);
}

export function DayArc() {
  const { viewWeekOffset, viewDay, sessions, runSessions, resetToToday, isViewingToday } = useTrackerStore();
  const [width, setWidth] = useState(REF_W);
  const abs = absOf(viewWeekOffset, viewDay);
  const absRef = useRef(abs);
  absRef.current = abs;

  // The days slide along the arc to their new places (offset follows the chosen day with a
  // spring) and a soft highlight pulses on the day you land on.
  const offset = useRef(new Animated.Value(abs)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const first = useRef(true);
  const [win, setWin] = useState({ lo: abs, hi: abs }); // the days that can be on screen while it moves
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setWin((w) => ({ lo: Math.min(w.lo, abs), hi: Math.max(w.hi, abs) }));
    Animated.spring(offset, { toValue: abs, stiffness: 190, damping: 19, mass: 1, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setWin({ lo: abs, hi: abs });
    });
    pulse.setValue(1);
    Animated.timing(pulse, { toValue: 0, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [abs]); // eslint-disable-line react-hooks/exhaustive-deps

  const strengthDays = useMemo(() => new Set(Object.values(activeSessions(sessions)).map((s) => FULL_TO_DAY_LABEL[s.day])), [sessions]);
  const runDays = useMemo(() => new Set(Object.keys(activeRuns(runSessions)) as DayLabel[]), [runSessions]);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderRelease: (_e, g) => {
        if (g.dx < -40) selectAbsDay(absRef.current + 1);
        else if (g.dx > 40) selectAbsDay(absRef.current - 1);
      },
    }),
  ).current;

  const monday = startOfWeekMonday(Date.now());
  const scale = width / REF_W;
  const today = isViewingToday();
  const todayAbs = absOf(0, getTodayShort());
  const named = new Date(monday + abs * 86_400_000).toLocaleDateString('en-GB', { weekday: 'long' });

  const columns: number[] = [];
  for (let a = win.lo - 3; a <= win.hi + 3; a++) columns.push(a);

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...pan.panHandlers}>
      {/* A soft highlight behind the chosen day that pulses when it changes. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.halo, { left: width / 2 - 36, opacity: pulse, transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1.12, 0.88] }) }] }]}
      />
      {/* "Today" sits here; on another day it shows that day's name, and a tap jumps back. */}
      <View style={styles.pillRow} pointerEvents="box-none">
        <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }}>
          <Pressable style={styles.pill} onPress={today ? undefined : resetToToday} accessibilityRole="button" accessibilityLabel={today ? 'Today' : 'Jump to today'}>
            <Text style={styles.pillText}>{today ? 'Today' : named}</Text>
          </Pressable>
        </Animated.View>
      </View>
      {columns.map((a) => {
        // Where it rests (laid out normally, so taps land right) and how it moves from there.
        const rest = slotAt(a - abs);
        const input = RELS.map((r) => a - r);
        const label = DAY_LABELS[((a % 7) + 7) % 7];
        const date = new Date(monday + a * 86_400_000).getDate();
        const isToday = a === todayAbs;
        const near = Math.abs(a - abs) <= 2;
        const center = offset.interpolate({ inputRange: [a - 1, a, a + 1], outputRange: [0, 1, 0], extrapolate: 'clamp' });
        return (
          <Animated.View
            key={a}
            pointerEvents={near ? 'auto' : 'none'}
            style={[
              styles.day,
              {
                left: width / 2 + rest.dx * scale - COL / 2,
                top: rest.top,
                opacity: offset.interpolate({ inputRange: input, outputRange: RELS.map((r) => slotAt(r).opacity), extrapolate: 'clamp' }),
                transform: [
                  { translateX: offset.interpolate({ inputRange: input, outputRange: RELS.map((r) => (slotAt(r).dx - rest.dx) * scale), extrapolate: 'clamp' }) },
                  { translateY: offset.interpolate({ inputRange: input, outputRange: RELS.map((r) => slotAt(r).top - rest.top), extrapolate: 'clamp' }) },
                  { scale: offset.interpolate({ inputRange: input, outputRange: RELS.map((r) => slotAt(r).scale / rest.scale), extrapolate: 'clamp' }) },
                ],
              },
            ]}
          >
            <Pressable onPress={() => selectAbsDay(a)} style={styles.dayInner} accessibilityRole="button" accessibilityLabel={`${label} ${date}`}>
              <View>
                <Text style={styles.label}>{label}</Text>
                <Animated.Text style={[styles.label, styles.labelOn, styles.overlay, { opacity: center }]}>{label}</Animated.Text>
              </View>
              <View>
                <Text style={[styles.date, isToday && styles.dateToday]}>{date}</Text>
                {isToday && <Animated.Text style={[styles.date, styles.overlay, { opacity: center }]}>{date}</Animated.Text>}
              </View>
              <View style={styles.dots}>
                {strengthDays.has(label) && <View style={[styles.dot, { backgroundColor: colors.strength }]} />}
                {runDays.has(label) && <View style={[styles.dot, { backgroundColor: colors.running }]} />}
              </View>
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: 122, marginTop: 2 },
  pillRow: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  pill: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.14)' },
  pillText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  halo: { position: 'absolute', top: 56, width: 72, height: 66, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)' },
  day: { position: 'absolute', width: COL },
  dayInner: { alignItems: 'center', gap: 3 },
  overlay: { position: 'absolute', left: 0, right: 0, textAlign: 'center' },
  label: { fontFamily: fonts.medium, fontSize: 14, textAlign: 'center', color: colors.muted },
  labelOn: { color: colors.text },
  date: { fontFamily: fonts.semiBold, fontSize: 19, textAlign: 'center', color: colors.text },
  dateToday: { color: colors.strength },
  dots: { flexDirection: 'row', gap: 3, height: 5, alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
});
