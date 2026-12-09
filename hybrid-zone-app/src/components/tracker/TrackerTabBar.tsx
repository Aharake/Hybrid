import React, { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, fonts } from '@/theme/trackerTokens';
import { NavFoodIcon, NavHomeIcon, NavRunIcon, NavWorkoutIcon } from '@/icons';
import { ActiveWorkoutBar } from './ActiveWorkoutBar';
import { TAB_ROUTES, type TabRouteName, type TrackerStackParamList } from '@/navigation/trackerTypes';

type IconC = (p: { size?: number; color?: string }) => React.ReactElement;

const ALL_ITEMS: { route: string; label: string; Icon: IconC }[] = [
  { route: 'HomeTab', label: 'Home', Icon: NavHomeIcon },
  { route: 'StrengthTab', label: 'Lift', Icon: NavWorkoutIcon },
  { route: 'RunningTab', label: 'Run', Icon: NavRunIcon },
  { route: 'FoodTab', label: 'Fuel', Icon: NavFoodIcon },
];
// Food shows up as soon as its screen is registered as a tab route.
const ITEMS = ALL_ITEMS.filter((i) => (TAB_ROUTES as readonly string[]).includes(i.route)) as { route: TabRouteName; label: string; Icon: IconC }[];

const SIDE = 16; // space between the bar and the screen edge
const PAD = 6; // space inside the bar around the pill
const FADE_H = 28;

// Each screen draws its own bar, so this remembers where the pill was: the next screen's
// pill starts there and slides across.
let lastIndex = 0;

interface Props {
  // The tab this screen belongs to; null for screens outside the tabs (Account).
  active: TabRouteName | null;
}

// Floating nav with a light pill that slides to the tab you pick. It can also be dragged:
// press anywhere on the bar, slide, and let go on the tab you want.
export function TrackerTabBar({ active }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();
  const { width } = useWindowDimensions();
  const slot = (width - SIDE * 2 - PAD * 2) / ITEMS.length;
  const activeIndex = ITEMS.findIndex((i) => i.route === active);

  const x = useRef(new Animated.Value((activeIndex < 0 ? 0 : lastIndex) * slot)).current;
  const grow = useRef(new Animated.Value(1)).current;
  const [hover, setHover] = useState<number | null>(null); // the tab under the finger while dragging
  const lit = hover ?? activeIndex;

  const slideTo = (i: number) => Animated.spring(x, { toValue: i * slot, useNativeDriver: true, speed: 18, bounciness: 7 }).start();
  const setGrow = (v: number) => Animated.spring(grow, { toValue: v, useNativeDriver: true, speed: 30, bounciness: 8 }).start();

  useEffect(() => {
    if (activeIndex < 0) return;
    slideTo(activeIndex);
    lastIndex = activeIndex;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, slot]);

  const go = (i: number) => {
    // Tapping the tab you're already on shouldn't rebuild it.
    if (i === activeIndex) {
      slideTo(i);
      return;
    }
    navigation.reset({ index: 0, routes: [{ name: ITEMS[i].route }] });
  };

  // The gesture handlers are made once, so they read the current values through a ref.
  const live = useRef({ slot, activeIndex, go, slideTo, setGrow });
  live.current = { slot, activeIndex, go, slideTo, setGrow };

  const indexAt = (pageX: number) => Math.max(0, Math.min(ITEMS.length - 1, Math.floor((pageX - SIDE - PAD) / live.current.slot)));

  const pan = useRef(
    PanResponder.create({
      // A tap stays with the button; only a sideways slide is taken over.
      onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => live.current.setGrow(1.12),
      onPanResponderMove: (_e, g) => {
        const s = live.current.slot;
        x.setValue(Math.max(0, Math.min((ITEMS.length - 1) * s, g.moveX - SIDE - PAD - s / 2)));
        setHover(indexAt(g.moveX));
      },
      onPanResponderRelease: (_e, g) => {
        const i = indexAt(g.moveX);
        setHover(null);
        live.current.setGrow(1);
        live.current.slideTo(i);
        live.current.go(i);
      },
      onPanResponderTerminate: () => {
        setHover(null);
        live.current.setGrow(1);
        if (live.current.activeIndex >= 0) live.current.slideTo(live.current.activeIndex);
      },
      onPanResponderTerminationRequest: () => false,
    }),
  ).current;

  return (
    <View style={styles.wrap}>
      {/* Content fades out above the bar instead of being cut off in a hard line. */}
      <View style={[styles.fade, { width }]} pointerEvents="none">
        <Svg width={width} height={FADE_H}>
          <Defs>
            <LinearGradient id="tabfade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.bg} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.bg} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={width} height={FADE_H} fill="url(#tabfade)" />
        </Svg>
      </View>
      <ActiveWorkoutBar />
      <View style={styles.bar} {...pan.panHandlers}>
        {(activeIndex >= 0 || hover !== null) && (
          <Animated.View pointerEvents="none" style={[styles.pill, { width: slot, transform: [{ translateX: x }, { scale: grow }] }]} />
        )}
        {ITEMS.map(({ route, label, Icon }, i) => {
          const on = i === lit;
          const color = on ? colors.onLight : colors.muted;
          return (
            <Pressable
              key={route}
              style={styles.item}
              onPress={() => {
                if (i !== activeIndex) slideTo(i);
                go(i);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: i === activeIndex }}
              accessibilityLabel={label}
            >
              <Icon size={21} color={color} />
              <Text style={[styles.label, { color }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, top: -FADE_H, height: FADE_H },
  wrap: { paddingHorizontal: SIDE, paddingTop: 8, paddingBottom: 20, backgroundColor: colors.bg },
  bar: {
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAD - 1,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  pill: { position: 'absolute', left: PAD - 1, top: 5, height: 52, borderRadius: 26, backgroundColor: colors.text },
  item: { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontFamily: fonts.semiBold, fontSize: 10.5 },
});
