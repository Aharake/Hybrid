import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fonts } from '@/theme/trackerTokens';
import { TrAccountIcon, TrChartIcon, TrHomeIcon, TrPlusIcon, TrRunningIcon, TrStrengthIcon } from '@/icons';
import { useAuthStore } from '@/store/authStore';
import { useTrackerStore } from '@/store/trackerStore';
import { useTutorialStore } from '@/store/tutorialStore';

const KEY = (userId: string) => `hyvo.tutorial.seen.${userId}`;

interface Slide {
  title: string;
  body: string;
  points: string[];
  visual: React.ReactNode;
}

const ring = (children: React.ReactNode) => <View style={styles.ring}>{children}</View>;

// A function (not a constant) so the styles below exist by the time it runs.
const makeSlides = (): Slide[] => [
  {
    title: 'Welcome to Hyvo',
    body: 'Strength training and running, tracked in one place. Here is a 30-second tour.',
    points: ['Home, Strength, Running and Profile are the four tabs along the bottom.', 'The + button in the middle starts a workout or a run from anywhere.'],
    visual: (
      <View style={styles.pillRow}>
        <TrHomeIcon size={24} color={colors.secondary} />
        <TrStrengthIcon size={24} color={colors.secondary} />
        <View style={styles.fakeFab}>
          <TrPlusIcon size={20} color={colors.bg} />
        </View>
        <TrRunningIcon size={24} color={colors.secondary} />
        <TrAccountIcon size={24} color={colors.secondary} />
      </View>
    ),
  },
  {
    title: 'Your week at a glance',
    body: 'Home shows your week and your latest activity.',
    points: [
      'A green mark under a day means you lifted. Blue means you ran.',
      'Tap "Month calendar" to see every day you trained.',
      'Tap any activity in Recent Activity to open its details.',
    ],
    visual: ring(<TrHomeIcon size={34} color={colors.secondary} />),
  },
  {
    title: 'Lifting, made quick',
    body: 'Open a session on the Strength tab and tap start.',
    points: [
      'Add a set with your weight and reps. Last time’s numbers are shown so you know what to beat.',
      'The rest timer buzzes your phone when your rest is over.',
      'Tap the arrow at the top to minimise the workout. It stays above the tab bar so you can get back to it any time.',
    ],
    visual: ring(<TrStrengthIcon size={34} color={colors.secondary} />),
  },
  {
    title: 'Run with GPS',
    body: 'Head to the Running tab (or tap +) to record a run.',
    points: ['Your route, distance and pace are recorded as you go.', 'Finished runs are saved to your history and show up on your calendar.'],
    visual: ring(<TrRunningIcon size={34} color={colors.secondary} />),
  },
  {
    title: 'See yourself get stronger',
    body: 'Everything you log builds a picture of your progress.',
    points: [
      'Strength → Progress shows how much stronger you are than the first time you logged each lift.',
      'Strength → Analytics has a graph for every exercise.',
      'Profile holds your achievements, units, rest timer and health connections.',
    ],
    visual: ring(<TrChartIcon size={34} color={colors.secondary} />),
  },
];

// A short, skippable tour shown once per account the first time the tracker
// opens, and again from Help & Support. Which accounts have seen it is kept on
// the device. Plain React Native only (no Reanimated), so nothing in it can
// trigger the worklet crash class.
export function AppTutorial() {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const accountLoaded = useTrackerStore((s) => s.accountLoaded);
  const open = useTutorialStore((s) => s.open);
  const show = useTutorialStore((s) => s.show);
  const hide = useTutorialStore((s) => s.hide);
  const { width } = useWindowDimensions();
  const scroll = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const SLIDES = useMemo(makeSlides, []);

  // First time this account has been seen: open the tour once.
  useEffect(() => {
    if (!userId || !accountLoaded) return;
    let cancelled = false;
    SecureStore.getItemAsync(KEY(userId))
      .then((v) => {
        if (cancelled || v) return;
        SecureStore.setItemAsync(KEY(userId), '1').catch(() => {});
        show();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId, accountLoaded, show]);

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  if (!open) return null;

  const last = index === SLIDES.length - 1;
  const goTo = (i: number) => {
    scroll.current?.scrollTo({ x: i * width, animated: true });
    setIndex(i);
  };
  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  return (
    <View style={styles.backdrop}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.topRow}>
          <View style={{ width: 60 }} />
          <Text style={styles.step}>
            {index + 1} / {SLIDES.length}
          </Text>
          <Pressable style={styles.skip} onPress={hide} hitSlop={10} accessibilityRole="button" accessibilityLabel="Skip tutorial">
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        </View>

        <ScrollView ref={scroll} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScrollEnd} style={{ flex: 1 }}>
          {SLIDES.map((s) => (
            <View key={s.title} style={[styles.slide, { width }]}>
              <View style={styles.visual}>{s.visual}</View>
              <Text style={styles.title}>{s.title}</Text>
              <Text style={styles.body}>{s.body}</Text>
              <View style={styles.points}>
                {s.points.map((p) => (
                  <View key={p} style={styles.pointRow}>
                    <View style={styles.bullet} />
                    <Text style={styles.pointText}>{p}</Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.dots}>
            {SLIDES.map((s, i) => (
              <View key={s.title} style={[styles.dot, i === index && styles.dotActive]} />
            ))}
          </View>
          <Pressable style={styles.btn} onPress={() => (last ? hide() : goTo(index + 1))}>
            <Text style={styles.btnText}>{last ? 'Get started' : 'Next'}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.bg, zIndex: 100 },
  safe: { flex: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10 },
  step: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.neutral500 },
  skip: { width: 60, alignItems: 'flex-end', paddingVertical: 6 },
  skipText: { fontFamily: fonts.semiBold, fontSize: 14.5, color: colors.accent200 },
  slide: { flex: 1, paddingHorizontal: 28, paddingTop: 24, alignItems: 'center' },
  visual: { height: 120, alignItems: 'center', justifyContent: 'center', marginBottom: 22 },
  ring: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  pillRow: { flexDirection: 'row', alignItems: 'center', gap: 20, backgroundColor: colors.surface, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 22 },
  fakeFab: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.semiBold, fontSize: 26, color: colors.text, textAlign: 'center' },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.neutral500, textAlign: 'center', marginTop: 10 },
  points: { alignSelf: 'stretch', gap: 12, marginTop: 24 },
  pointRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green, marginTop: 8 },
  pointText: { flex: 1, fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21, color: colors.accent200 },
  footer: { paddingHorizontal: 24, paddingBottom: 18, gap: 18 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.surface },
  dotActive: { width: 20, backgroundColor: colors.secondary },
  btn: { alignItems: 'center', backgroundColor: colors.text, borderRadius: 999, paddingVertical: 15 },
  btnText: { fontFamily: fonts.semiBold, fontSize: 15.5, color: colors.bg },
});
