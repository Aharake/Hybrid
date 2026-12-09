import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/theme/trackerTokens';
import { DAY_LABELS, FULL_TO_DAY_LABEL, getTodayShort, type DayLabel } from '@/engine/calendar';
import { startOfWeekMonday } from '@/engine/dates';
import { useTrackerStore, activeSessions, activeRuns } from '@/store/trackerStore';

// The day picker on Home: the chosen day sits low and large in the middle, the days either
// side curve up and fade. Tap a day or swipe sideways to move through the weeks.
const REF_W = 358;
const COL = 60;
const SLOTS = [
  { dx: -145, top: 34, opacity: 0.35, label: 14, date: 19 },
  { dx: -69, top: 50, opacity: 0.6, label: 14, date: 19 },
  { dx: 0, top: 62, opacity: 1, label: 15, date: 22 },
  { dx: 69, top: 50, opacity: 0.6, label: 14, date: 19 },
  { dx: 145, top: 34, opacity: 0.35, label: 14, date: 19 },
];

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
  const named = new Date(monday + abs * 86_400_000).toLocaleDateString('en-GB', { weekday: 'long' });

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...pan.panHandlers}>
      {/* "Today" sits here; on another day it shows that day's name, and a tap jumps back. */}
      <View style={styles.pillRow} pointerEvents="box-none">
        <Pressable style={styles.pill} onPress={today ? undefined : resetToToday} accessibilityRole="button" accessibilityLabel={today ? 'Today' : 'Jump to today'}>
          <Text style={styles.pillText}>{today ? 'Today' : named}</Text>
        </Pressable>
      </View>
      {SLOTS.map((slot, i) => {
        const a = abs + (i - 2);
        const label = DAY_LABELS[((a % 7) + 7) % 7];
        const date = new Date(monday + a * 86_400_000).getDate();
        const isMid = i === 2;
        const isToday = a === absOf(0, getTodayShort());
        return (
          <Pressable
            key={i}
            onPress={() => selectAbsDay(a)}
            style={[styles.day, { left: width / 2 + slot.dx * scale - COL / 2, top: slot.top, opacity: slot.opacity }]}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${date}`}
          >
            <Text style={[styles.label, { fontSize: slot.label }, isMid && styles.labelOn]}>{label}</Text>
            <Text style={[styles.date, { fontSize: slot.date }, isToday && !isMid && styles.dateToday]}>{date}</Text>
            <View style={styles.dots}>
              {strengthDays.has(label) && <View style={[styles.dot, { backgroundColor: colors.strength }]} />}
              {runDays.has(label) && <View style={[styles.dot, { backgroundColor: colors.running }]} />}
            </View>
          </Pressable>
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
  day: { position: 'absolute', width: COL, alignItems: 'center', gap: 3 },
  label: { fontFamily: fonts.medium, color: colors.muted },
  labelOn: { color: colors.text },
  date: { fontFamily: fonts.semiBold, color: colors.text },
  dateToday: { color: colors.strength },
  dots: { flexDirection: 'row', gap: 3, height: 5, alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
});
