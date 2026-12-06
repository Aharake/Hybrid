import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, fonts } from '@/theme/trackerTokens';
import { NavFoodIcon, NavHomeIcon, NavRunIcon, NavWorkoutIcon } from '@/icons';
import { ActiveWorkoutBar } from './ActiveWorkoutBar';
import { TAB_ROUTES, type TabRouteName, type TrackerStackParamList } from '@/navigation/trackerTypes';

type IconC = (p: { size?: number; color?: string }) => React.ReactElement;

const ALL_ITEMS: { route: string; label: string; Icon: IconC }[] = [
  { route: 'HomeTab', label: 'Home', Icon: NavHomeIcon },
  { route: 'StrengthTab', label: 'Workout', Icon: NavWorkoutIcon },
  { route: 'RunningTab', label: 'Run', Icon: NavRunIcon },
  { route: 'FoodTab', label: 'Food', Icon: NavFoodIcon },
];
// Food shows up as soon as its screen is registered as a tab route.
const ITEMS = ALL_ITEMS.filter((i) => (TAB_ROUTES as readonly string[]).includes(i.route)) as { route: TabRouteName; label: string; Icon: IconC }[];

interface Props {
  // The tab this screen belongs to; null for screens outside the tabs (Account).
  active: TabRouteName | null;
}

// Floating nav: the active tab is a light pill with its icon and name, the others
// are icons only.
export function TrackerTabBar({ active }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<TrackerStackParamList>>();

  return (
    <View style={styles.wrap}>
      <ActiveWorkoutBar />
      <View style={styles.bar}>
        {ITEMS.map(({ route, label, Icon }) => {
          const on = route === active;
          return (
            <Pressable
              key={route}
              style={on ? styles.itemOn : styles.item}
              onPress={() => {
                // Tapping the tab you're already on shouldn't rebuild it.
                if (!on) navigation.reset({ index: 0, routes: [{ name: route }] });
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={label}
            >
              <Icon size={on ? 20 : 22} color={on ? colors.onLight : colors.muted} />
              {on && <Text style={styles.label}>{label}</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 20, backgroundColor: colors.bg },
  bar: {
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.raised,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  item: { width: 56, height: 48, alignItems: 'center', justifyContent: 'center' },
  itemOn: { height: 48, paddingHorizontal: 16, borderRadius: 24, backgroundColor: colors.text, flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontFamily: fonts.semiBold, fontSize: 14, color: colors.onLight },
});
