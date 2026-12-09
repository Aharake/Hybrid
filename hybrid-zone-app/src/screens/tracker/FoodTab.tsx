import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Swipeable } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import { MacroChip, MacroIcon, type MacroKind } from '@/components/tracker/MacroBits';
import { TrackerTabBar } from '@/components/tracker/TrackerTabBar';
import { Bar, Overline, PageTitle, Ring, RoundButton, SecondaryButton, card } from '@/components/tracker/v2';
import { TrChevLeftIcon, TrChevRightIcon, TrFlameIcon, TrMonthIcon, TrPlusIcon, TrTrashIcon, TargetIcon } from '@/icons';
import { colors, fonts } from '@/theme/trackerTokens';
import type { Meal } from '@/api/food';
import { useFoodStore } from '@/store/foodStore';
import { useHealthStore } from '@/store/healthStore';
import { dayKey } from '@/engine/dates';
import { DEFAULT_WATER_ML, GLASS_ML, GOALS, MEAL_LABEL } from '@/engine/nutrition';
import type { TrackerStackParamList } from '@/navigation/trackerTypes';

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB');
const MEAL_ORDER: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];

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
  const glasses = Math.max(1, Math.round(waterGoal / GLASS_ML));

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

        {/* Calories stay put; the area under them swipes between macros and water */}
        <View style={[card, styles.bigCard]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.bigNum}>{goal ? fmt(Math.abs(left)) : fmt(t.kcal)}</Text>
            <Text style={styles.bigLbl}>{goal ? (left >= 0 ? 'Calories left' : 'Calories over') : 'Calories eaten'}</Text>
            <Text style={styles.bigSub}>
              {fmt(t.kcal)} eaten{isToday && burned != null ? ` · ${fmt(burned)} burned` : ''}
            </Text>
          </View>
          <Ring size={118} stroke={10} progress={goal ? t.kcal / goal : 0}>
            <View style={styles.flameCircle}>
              <TrFlameIcon size={23} color={colors.text} />
            </View>
          </Ring>
        </View>

        <View>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / pageW))}
            style={{ width: pageW }}
          >
            <View style={[styles.macroCards, { width: pageW }]}>
              <MacroCard label="Protein" eaten={t.protein} target={target?.protein} color={colors.protein} icon="protein" />
              <MacroCard label="Carbs" eaten={t.carbs} target={target?.carbs} color={colors.carbs} icon="carbs" />
              <MacroCard label="Fat" eaten={t.fat} target={target?.fat} color={colors.fat} icon="fat" />
            </View>

            <View style={[card, styles.waterCard, { width: pageW }]}>
              <View style={styles.waterTop}>
                <View style={styles.waterLeft}>
                  <View style={styles.waterIco}>
                    <Svg width={16} height={16} viewBox="0 0 24 24" fill={colors.water}>
                      <Path d="M12 3.5c3 3.8 6 7 6 10.5a6 6 0 01-12 0c0-3.5 3-6.7 6-10.5z" />
                    </Svg>
                  </View>
                  <View>
                    <Text style={styles.waterNum}>
                      {(t.waterMl / 1000).toFixed(1)} L<Text style={styles.waterOf}> / {(waterGoal / 1000).toFixed(1)} L</Text>
                    </Text>
                    <Text style={styles.waterSub}>
                      Water · {Math.floor(t.waterMl / GLASS_ML)} of {glasses} glasses
                    </Text>
                  </View>
                </View>
                <Pressable style={styles.waterAdd} onPress={() => setWater(t.waterMl + GLASS_ML)} accessibilityRole="button" accessibilityLabel={`Add ${GLASS_ML} ml`}>
                  <TrPlusIcon size={12} color={colors.text} />
                  <Text style={styles.waterAddText}>{GLASS_ML} ml</Text>
                </Pressable>
              </View>
              <View style={styles.glasses}>
                {Array.from({ length: glasses }, (_, i) => (
                  <Pressable
                    key={i}
                    onPress={() => setWater((i + 1) * GLASS_ML === t.waterMl ? i * GLASS_ML : (i + 1) * GLASS_ML)}
                    style={[styles.glass, i < Math.floor(t.waterMl / GLASS_ML) && styles.glassOn]}
                    accessibilityLabel={`${i + 1} glasses`}
                  />
                ))}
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
          <SecondaryButton light label="Log food" icon={<TrPlusIcon size={14} color={colors.onLight} />} onPress={() => navigation.navigate('AddFood')} />
        </View>
        {logs.length === 0 ? (
          <Text style={styles.empty}>{isToday ? 'Nothing logged yet today. Tap Log food to start.' : 'Nothing logged on this day.'}</Text>
        ) : (
          <View style={{ gap: 18 }}>
            {MEAL_ORDER.map((meal) => ({ meal, items: logs.filter((x) => x.meal === meal).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }))
              .filter((s) => s.items.length > 0)
              .map((s) => (
                <View key={s.meal} style={{ gap: 10 }}>
                  <View style={styles.mealHead}>
                    <Text style={styles.mealName}>{MEAL_LABEL[s.meal]}</Text>
                    <Text style={styles.mealKcal}>{fmt(s.items.reduce((n, x) => n + x.kcal, 0))} kcal</Text>
                  </View>
            {s.items.map((e) => (
                <Swipeable
                  key={e.id}
                  renderRightActions={() => (
                    <Pressable style={styles.swipeDel} onPress={() => removeEntry(e.id)} accessibilityLabel={`Remove ${e.name}`}>
                      <TrTrashIcon size={18} color={colors.text} />
                    </Pressable>
                  )}
                  overshootRight={false}
                >
                  <Pressable style={[card, styles.foodRow]} onLongPress={() => confirmDelete(e.id, e.name)}>
                    <View style={styles.thumb}>
                      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                        <Path d="M3 11h18a9 9 0 01-18 0zM8 8c0-2 1-3 2-3M12 8c0-2.5 1-4 2.5-4" />
                      </Svg>
                    </View>
                    <View style={{ flex: 1, gap: 5 }}>
                      <View style={styles.foodTop}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {e.name}
                        </Text>
                        <Text style={styles.foodTime}>{new Date(e.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text>
                      </View>
                      <View style={styles.kcalLine}>
                        <TrFlameIcon size={13} color={colors.text} />
                        <Text style={styles.kcal}>{fmt(e.kcal)} kcal</Text>
                        <Text style={styles.foodMeta} numberOfLines={1}>
                          · {e.amount}
                        </Text>
                      </View>
                      <View style={styles.macroLine}>
                        <MacroChip kind="protein" g={e.protein} />
                        <MacroChip kind="carbs" g={e.carbs} />
                        <MacroChip kind="fat" g={e.fat} />
                      </View>
                    </View>
                  </Pressable>
                </Swipeable>
            ))}
                </View>
              ))}
          </View>
        )}
      </ScrollView>
      <TrackerTabBar active="FoodTab" />
    </SafeAreaView>
  );
}

function MacroCard({ label, eaten, target, color, icon }: { label: string; eaten: number; target?: number; color: string; icon: MacroKind }) {
  const left = target != null ? Math.round(target - eaten) : null;
  return (
    <View style={[card, styles.macroCard]}>
      <View style={styles.macroTop}>
        <View style={{ gap: 2 }}>
          <Text style={styles.macroNum}>{left != null ? `${Math.abs(left)}g` : `${Math.round(eaten)}g`}</Text>
          <Text style={styles.macroLabel}>{left != null ? `${label} ${left >= 0 ? 'left' : 'over'}` : label}</Text>
        </View>
        <MacroIcon kind={icon} size={15} />
      </View>
      <Bar progress={target ? eaten / target : 0} color={color} height={6} track={colors.line} />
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
  bigCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 26, paddingVertical: 22, paddingHorizontal: 20 },
  waterCard: { padding: 14, gap: 12, borderRadius: 20 },
  waterTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  waterLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  waterIco: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  waterAdd: { height: 34, paddingHorizontal: 12, borderRadius: 20, backgroundColor: colors.raised, flexDirection: 'row', alignItems: 'center', gap: 5 },
  waterAddText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.text },
  bigNum: { fontFamily: fonts.bold, fontSize: 52, lineHeight: 54, letterSpacing: -2, color: colors.text },
  bigLbl: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted },
  bigSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.subtle, marginTop: 6 },
  flameCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  macroCards: { flexDirection: 'row', gap: 8 },
  macroCard: { flex: 1, borderRadius: 20, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 14, gap: 10 },
  macroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  macroNum: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
  macroLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.faint },
  dotOn: { width: 18, backgroundColor: colors.text },
  waterNum: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
  waterOf: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  waterSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  glasses: { flexDirection: 'row', gap: 4 },
  glass: { flex: 1, height: 22, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 7, borderBottomRightRadius: 7, backgroundColor: colors.line },
  glassOn: { backgroundColor: colors.water },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  targetIco: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: fonts.semiBold, fontSize: 15, color: colors.text },
  rowSub: { fontFamily: fonts.regular, fontSize: 12.5, color: colors.subtle, marginTop: 2 },
  editBtn: { height: 34, paddingHorizontal: 16, borderRadius: 17, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  editText: { fontFamily: fonts.semiBold, fontSize: 13, color: colors.onLight },
  trackedHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingHorizontal: 4 },
  empty: { fontFamily: fonts.regular, fontSize: 13, color: colors.subtle, paddingHorizontal: 4 },
  mealHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 4 },
  mealName: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  mealKcal: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  foodRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 22 },
  thumb: { width: 64, height: 64, borderRadius: 16, backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center' },
  foodTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  foodTime: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  kcalLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  kcal: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  foodMeta: { flex: 1, fontFamily: fonts.regular, fontSize: 12, color: colors.subtle },
  macroLine: { flexDirection: 'row', gap: 12 },
  swipeDel: { width: 64, marginLeft: 8, borderRadius: 22, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
});
