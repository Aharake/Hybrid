import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts, radius } from '@/theme/trackerTokens';
import { useTrackerStore, LOGGABLE_ACTIVITY_TYPES, ACTIVITY_ICONS } from '@/store/trackerStore';
import { distanceUnitLabel, distanceValueOnly, fmtDistance } from '@/engine/units';
import { pathDistanceKm } from '@/engine/gps';
import { daysBetween, shortDate } from '@/engine/dates';
import { RoutePickerModal } from '@/components/tracker/RoutePickerModal';
import { DetailScreenHeader } from '@/components/tracker/DetailScreenHeader';
import { MetricIcon } from '@/components/tracker/iconMap';

export function LogActivityFormScreen() {
  const navigation = useNavigation();
  const {
    logActivityType,
    logActivityTitle,
    logActivityDuration,
    logActivityDistance,
    logActivityDate,
    logActivityPath,
    setLogActivityDate,
    setLogActivityPath,
    selectLogActivityType,
    setLogActivityTitle,
    setLogActivityDuration,
    setLogActivityDistance,
    saveLoggedActivity,
    unitSystem,
  } = useTrackerStore();

  const [pickingRoute, setPickingRoute] = useState(false);
  const typeInfo = LOGGABLE_ACTIVITY_TYPES.find((t) => t.id === logActivityType)!;
  const canSave = parseFloat(logActivityDuration) > 0;

  const handleSave = () => {
    if (!canSave) return;
    saveLoggedActivity();
    navigation.goBack();
  };

  const now = Date.now();
  const when = new Date(logActivityDate);
  const daysAgo = daysBetween(logActivityDate, now);
  const dayLabel = daysAgo === 0 ? 'Today' : daysAgo === 1 ? 'Yesterday' : `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][when.getDay()]} ${shortDate(logActivityDate)}`;
  const timeLabel = `${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`;
  const shiftDay = (n: number) => {
    const d = new Date(logActivityDate);
    d.setDate(d.getDate() + n);
    setLogActivityDate(d.getTime());
  };
  // Hours and minutes wrap inside the same day (23:00 + 1h = 00:00 that day), so stepping the time never changes the date.
  const shiftTime = (hours: number, minutes: number) => {
    const d = new Date(logActivityDate);
    d.setHours((d.getHours() + hours + 24) % 24, (d.getMinutes() + minutes + 60) % 60);
    setLogActivityDate(d.getTime());
  };
  const routeKm = pathDistanceKm(logActivityPath);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <DetailScreenHeader title="Log Activity" variant="x" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View>
          <Text style={styles.sectionTitle}>Type</Text>
          <View style={styles.typeRow}>
            {LOGGABLE_ACTIVITY_TYPES.map((t) => {
              const active = logActivityType === t.id;
              return (
                <Pressable key={t.id} style={[styles.typeBtn, active && styles.typeBtnActive]} onPress={() => selectLogActivityType(t.id)}>
                  <MetricIcon id={ACTIVITY_ICONS[t.id]} size={18} color={active ? colors.bg : colors.text} />
                </Pressable>
              );
            })}
          </View>
        </View>

        <View>
          <Text style={styles.kicker}>Title</Text>
          <TextInput style={styles.input} placeholder={typeInfo.defaultTitle} placeholderTextColor={colors.neutral500} value={logActivityTitle} onChangeText={setLogActivityTitle} />
        </View>

        <View>
          <Text style={styles.kicker}>When did it start?</Text>
          <View style={styles.whenRow}>
            <View style={styles.stepper}>
              <Pressable style={styles.stepBtn} onPress={() => shiftDay(-1)} hitSlop={6} accessibilityLabel="Previous day">
                <Text style={styles.stepGlyph}>‹</Text>
              </Pressable>
              <Text style={styles.stepValue}>{dayLabel}</Text>
              <Pressable style={[styles.stepBtn, daysAgo === 0 && styles.stepOff]} onPress={() => shiftDay(1)} disabled={daysAgo === 0} hitSlop={6} accessibilityLabel="Next day">
                <Text style={styles.stepGlyph}>›</Text>
              </Pressable>
            </View>
            <View style={styles.stepper}>
              <Pressable style={styles.stepBtn} onPress={() => shiftTime(0, -5)} hitSlop={6} accessibilityLabel="Five minutes earlier">
                <Text style={styles.stepGlyph}>–</Text>
              </Pressable>
              <Pressable onPress={() => shiftTime(1, 0)} onLongPress={() => shiftTime(-1, 0)} accessibilityHint="Tap for an hour later, hold for an hour earlier">
                <Text style={styles.stepValue}>{timeLabel}</Text>
              </Pressable>
              <Pressable style={styles.stepBtn} onPress={() => shiftTime(0, 5)} hitSlop={6} accessibilityLabel="Five minutes later">
                <Text style={styles.stepGlyph}>+</Text>
              </Pressable>
            </View>
          </View>
          <Text style={styles.helper}>Tap the time for +1 hour, hold it for −1 hour. The – and + buttons move 5 minutes.</Text>
        </View>

        <View>
          <Text style={styles.kicker}>Duration (min)</Text>
          <TextInput style={styles.input} placeholder="0" placeholderTextColor={colors.neutral500} keyboardType="numeric" value={logActivityDuration} onChangeText={setLogActivityDuration} />
        </View>

        {typeInfo.hasDistance && (
          <View>
            <Text style={styles.kicker}>Distance ({distanceUnitLabel(unitSystem)}) — optional</Text>
            <TextInput style={styles.input} placeholder="0" placeholderTextColor={colors.neutral500} keyboardType="numeric" value={logActivityDistance} onChangeText={setLogActivityDistance} />
          </View>
        )}

        {typeInfo.hasDistance && (
          <View>
            <Text style={styles.kicker}>Route — optional</Text>
            <Pressable style={styles.routeBtn} onPress={() => setPickingRoute(true)}>
              <Text style={styles.routeBtnText}>
                {logActivityPath.length > 1 ? `Route drawn · ${fmtDistance(routeKm, unitSystem, 2)} · Edit` : 'Pick the route on a map'}
              </Text>
            </Pressable>
          </View>
        )}

        <Pressable style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]} disabled={!canSave} onPress={handleSave}>
          <Text style={styles.saveBtnText}>Save Activity</Text>
        </Pressable>
      </ScrollView>
      <RoutePickerModal
        visible={pickingRoute}
        initialPath={logActivityPath}
        unitSystem={unitSystem}
        onCancel={() => setPickingRoute(false)}
        onDone={(path) => {
          setPickingRoute(false);
          setLogActivityPath(path);
          // A drawn route gives the distance, so the field doesn't have to be typed.
          if (path.length > 1) setLogActivityDistance(distanceValueOnly(pathDistanceKm(path), unitSystem, 2));
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 30, gap: 20 },
  sectionTitle: { fontFamily: fonts.medium, fontSize: 16, color: colors.text, marginBottom: 10 },
  typeRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  typeBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  typeBtnActive: { backgroundColor: colors.text },
  kicker: { fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase', color: colors.neutral500, marginBottom: 6, fontFamily: fonts.regular },
  whenRow: { gap: 10 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 6, paddingHorizontal: 8 },
  stepBtn: { width: 38, height: 34, alignItems: 'center', justifyContent: 'center' },
  stepOff: { opacity: 0.3 },
  stepGlyph: { fontFamily: fonts.medium, fontSize: 22, color: colors.text },
  stepValue: { fontFamily: fonts.medium, fontSize: 14.5, color: colors.text, textAlign: 'center', minWidth: 110 },
  helper: { fontFamily: fonts.regular, fontSize: 11.5, color: colors.neutral500, marginTop: 6 },
  routeBtn: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 14, paddingHorizontal: 14 },
  routeBtnText: { fontFamily: fonts.medium, fontSize: 14, color: colors.accent200 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 14, fontSize: 14, color: colors.text, fontFamily: fonts.regular },
  saveBtn: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.text, borderRadius: 999, paddingVertical: 15 },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText: { fontFamily: fonts.medium, fontSize: 14.5, color: colors.bg },
});
