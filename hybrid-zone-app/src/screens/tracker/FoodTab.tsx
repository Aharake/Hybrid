import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Swipeable } from 'react-native-gesture-handler';
import { TrackerTabBar } from '@/components/tracker/TrackerTabBar';
import { Bar, Overline, PageTitle, Ring, RoundButton, SecondaryButton, card } from '@/components/tracker/v2';
import { TrChevLeftIcon, TrChevRightIcon, TrMonthIcon, TrPlusIcon, TrTrashIcon, TargetIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import { useFoodStore } from '@/store/foodStore';
import { useHealthStore } from '@/store/healthStore';
import { dayKey } from '@/engine/dates';
import { DEFAULT_WATER_ML, GLASS_ML, GOALS, MEAL_LABEL } from '@/engine/nutrition';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');

function dayTitle(day: string): { top: string; sub: string } {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const today = dayKey(Date.now());
  const yesterday = dayKey(Date.now() - 86_400_000);
  const top = day === today ? 'Today' : day === yesterday ? 'Yesterday' : date.toLocaleDateString('en-GB', { weekday: 'long' });
  return { top, sub: date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }) };
}

export function FoodTab() {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { width } = useWindowDimensions();
  const { day, days, target, ensure, shiftDay, setDay, removeEntry, setWater, totalsFor } = useFoodStore();
  const burned = useHealthStore((s) => s.snapshot?.activeCalories ?? null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    ensure().catch(() => {});
  }, [ensure]);

  const today = dayKey(Date.now());
  const isToday = day === today;
  const t = totalsFor(day);
  const logs = days[day]?.logs ?? [];
  const goal = target?.kcal ?? 0;
  const left = goal - t.kcal;
  const waterGoal = target?.waterMl ?? DEFAULT_WATER_ML;
  const title = dayTitle(day);
  const pageW = width - 32;

  const confirmDelete = (id: string, name: string) =>
    Alert.alert(`Remove ${name}?`, undefined, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeEntry(id) },
    ]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <PageTitle
          line1="Fuel"
          line2="your training"
          accent={colors.protein}
          accentOnLine1
          right={
            <RoundButton label="Food calendar" onPress={() => navigation.navigate('FoodCalendar')}>
              <TrMonthIcon size={18} color={colors.text} />
            </RoundButton>
          }
        />

        <View style={styles.dayRow}>
          <Pressable style={styles.dayArrow} onPress={() => shiftDay(-1)} accessibilityLabel="Previous day" hitSlop={8}>
            <TrChevLeftIcon size={16} color={colors.text} />
          </Pressable>
          <Pressable style={{ alignItems: 'center' }} onPress={() => setDay(today)} accessibilityLabel="Go to today">
            <Text style={styles.dayTop}>{title.top}</Text>
            <Text style={styles.daySub}>{title.sub}</Text>
          </Pressable>
          <Pressable style={[styles.dayArrow, isToday && { opacity: 0.3 }]} onPress={() => !isToday && shiftDay(1)} disabled={isToday} accessibilityLabel="Next day" hitSlop={8}>
            <TrChevRightIcon size={16} color={colors.text} />
          </Pressable>
        </View>

        {/* Calories (swipe for water) */}
        <View>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / pageW))}
            style={{ width: pageW }}
          >
            <View style={[card, styles.bigCard, { width: pageW, borderRadius: 24 }]}>
              <View style={styles.ringRow}>
                <Ring size={128} stroke={10} progress={goal ? t.kcal / goal : 0}>
                  <Text style={styles.ringNum}>{goal ? fmt(Math.abs(left)) : fmt(t.kcal)}</Text>
                  <Text style={styles.ringLbl}>{goal ? (left >= 0 ? 'Calories left' : 'Calories over') : 'Calories eaten'}</Text>
                </Ring>
                <View style={{ flex: 1, gap: 12 }}>
                  <MacroLine label="Protein" eaten={t.protein} target={target?.protein} color={colors.protein} />
                  <MacroLine label="Carbs" eaten={t.carbs} target={target?.carbs} color={colors.carbs} />
                  <MacroLine label="Fat" eaten={t.fat} target={target?.fat} color={colors.fat} />
                </View>
              </View>
              <View style={styles.pill}>
                <Text style={styles.pillText}>
                  {fmt(t.kcal)} eaten{isToday && burned != null ? ` · ${fmt(burned)} burned` : ''}
                </Text>
              </View>
            </View>

            <View style={[card, styles.bigCard, { width: pageW, borderRadius: 24 }]}>
              <Overline>Water</Overline>
              <Text style={styles.waterNum}>
                {(t.waterMl / 1000).toFixed(1)} L<Text style={styles.waterOf}> / {(waterGoal / 1000).toFixed(1)} L</Text>
              </Text>
              <Text style={styles.waterSub}>
                {Math.floor(t.waterMl / GLASS_ML)} of {Math.round(waterGoal / GLASS_ML)} glasses
              </Text>
              <View style={styles.glasses}>
                {Array.from({ length: Math.round(waterGoal / GLASS_ML) }, (_, i) => (
                  <Pressable
                    key={i}
                    onPress={() => setWater((i + 1) * GLASS_ML === t.waterMl ? i * GLASS_ML : (i + 1) * GLASS_ML)}
                    style={[styles.glass, i < Math.floor(t.waterMl / GLASS_ML) && styles.glassOn]}
                    accessibilityLabel={`${i + 1} glasses`}
                  />
                ))}
              </View>
              <View style={styles.waterBtns}>
                <SecondaryButton label="Remove glass" onPress={() => setWater(t.waterMl - GLASS_ML)} />
                <SecondaryButton label={`Add ${GLASS_ML} ml`} icon={<TrPlusIcon size={13} color={colors.text} />} onPress={() => setWater(t.waterMl + GLASS_ML)} />
              </View>
            </View>
          </ScrollView>
          <View style={styles.dots}>
            {[0, 1].map((i) => (
              <View key={i} style={[styles.dot, page === i && styles.dotOn]} />
            ))}
          </View>
        </View>

        {/* Daily target */}
        <Pressable style={[card, styles.targetRow]} onPress={() => navigation.navigate('CalorieTarget')} accessibilityRole="button">
          <View style={styles.targetIco}>
            <TargetIcon size={18} color={colors.text} />
          </View>
          <View style={{ flex: 1 }}>
            {target ? (
              <>
                <Text style={styles.rowTitle}>Daily target · {GOALS.find((g) => g.id === target.goal)?.label}</Text>
                <Text style={styles.rowSub}>
                  {fmt(target.kcal)} kcal · {target.protein} g protein
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.rowTitle}>Set your daily target</Text>
                <Text style={styles.rowSub}>Takes 30 seconds — we fill in what we know</Text>
              </>
            )}
          </View>
          <View style={styles.editBtn}>
            <Text style={styles.editText}>{target ? 'Edit' : 'Set'}</Text>
          </View>
        </Pressable>

        {/* Tracked foods */}
        <View style={styles.trackedHead}>
          <Overline>Tracked foods</Overline>
          <SecondaryButton label="Add food" icon={<TrPlusIcon size={13} color={colors.text} />} onPress={() => navigation.navigate('AddFood')} />
        </View>
        {logs.length === 0 ? (
          <Text style={styles.empty}>{isToday ? 'Nothing logged yet today. Tap Add food to start.' : 'Nothing logged on this day.'}</Text>
        ) : (
          <View style={{ gap: 10 }}>
            {[...logs]
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .map((e) => (
                <Swipeable
                  key={e.id}
                  renderRightActions={() => (
                    <Pressable style={styles.swipeDel} onPress={() => removeEntry(e.id)} accessibilityLabel={`Remove ${e.name}`}>
                      <TrTrashIcon size={18} color={colors.text} />
                    </Pressable>
                  )}
                  overshootRight={false}
                >
                  <Pressable style={[card, styles.foodRow, { borderRadius: 18 }]} onLongPress={() => confirmDelete(e.id, e.name)}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {e.name}
                      </Text>
                      <Text style={styles.rowSub}>
                        {MEAL_LABEL[e.meal]} · {new Date(e.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · {e.amount}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 3 }}>
                      <Text style={styles.kcal}>{fmt(e.kcal)} kcal</Text>
                      <Text style={styles.macros}>
                        <Text style={{ color: colors.protein }}>{Math.round(e.protein)}g</Text> <Text style={{ color: colors.carbs }}>{Math.round(e.carbs)}g</Text>{' '}
                        <Text style={{ color: colors.fat }}>{Math.round(e.fat)}g</Text>
                      </Text>
                    </View>
                  </Pressable>
                </Swipeable>
              ))}
          </View>
        )}
      </ScrollView>
      <TrackerTabBar active="FoodTab" />
    </SafeAreaView>
  );
}

function MacroLine({ label, eaten, target, color }: { label: string; eaten: number; target?: number; color: string }) {
  const left = target != null ? Math.round(target - eaten) : null;
  return (
    <View style={{ gap: 5 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={styles.macroLabel}>{label}</Text>
        <Text style={styles.macroVal}>{left != null ? (left >= 0 ? `${left}g left` : `${-left}g over`) : `${Math.round(eaten)}g`}</Text>
      </View>
      <Bar progress={target ? eaten / target : 0} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 40, gap: 12 },
  dayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, marginTop: 6 },
  dayArrow: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  dayTop: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  daySub: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 1 },
  bigCard: { padding: 16, gap: 14 },
  ringRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  ringNum: { fontFamily: fonts.bold, fontSize: 28, letterSpacing: -0.8, color: colors.text },
  ringLbl: { fontFamily: fonts.medium, fontSize: 11, color: colors.muted, marginTop: 1 },
  pill: { alignSelf: 'flex-start', backgroundColor: colors.raised, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  pillText: { fontFamily: fonts.medium, fontSize: 12, color: colors.text2 },
  macroLabel: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.text2 },
  macroVal: { fontFamily: fonts.semiBold, fontSize: 12.5, color: colors.text },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.ghost },
  dotOn: { backgroundColor: colors.text },
  waterNum: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: -1, color: colors.text },
  waterOf: { fontFamily: fonts.medium, fontSize: 16, color: colors.muted },
  waterSub: { fontFamily: fonts.regular, fontSize: 13, color: colors.subtle, marginTop: -8 },
  glasses: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  glass: { width: 22, height: 30, borderRadius: 6, borderWidth: 1.5, borderColor: colors.line },
  glassOn: { backgroundColor: colors.water, borderColor: colors.water },
  waterBtns: { flexDirection: 'row', gap: 8 },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  targetIco: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  rowSub: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.subtle, marginTop: 2 },
  editBtn: { height: 34, paddingHorizontal: 16, borderRadius: 17, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  editText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.onLight },
  trackedHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingHorizontal: 4 },
  empty: { fontFamily: fonts.regular, fontSize: 13, color: colors.subtle, paddingHorizontal: 4 },
  foodRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  kcal: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  macros: { fontFamily: fonts.medium, fontSize: 11.5 },
  swipeDel: { width: 64, marginLeft: 8, borderRadius: 18, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
});
