import React from 'react';
import { View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors } from '@/theme/trackerTokens';
import type { TrackerStackParamList } from './trackerTypes';

import { HomeTab } from '@/screens/tracker/HomeTab';
import { StrengthTab } from '@/screens/tracker/StrengthTab';
import { SessionOverview } from '@/screens/tracker/SessionOverview';
import { FinishWorkoutScreen } from '@/screens/tracker/FinishWorkoutScreen';
import { ExerciseDetail } from '@/screens/tracker/ExerciseDetail';
import { RunningTab } from '@/screens/tracker/RunningTab';
import { ViewAllOverview } from '@/screens/tracker/ViewAllOverview';
import { AllActivities } from '@/screens/tracker/AllActivities';
import { ActivityCalendarScreen } from '@/screens/tracker/ActivityCalendarScreen';
import { AccountTab } from '@/screens/tracker/AccountTab';
import { CustomWorkoutScreen } from '@/screens/tracker/CustomWorkoutScreen';
import { ProgramEditorScreen } from '@/screens/tracker/ProgramEditorScreen';
import { AnalyticsHubScreen } from '@/screens/tracker/AnalyticsHubScreen';
import { ProgressScreen } from '@/screens/tracker/ProgressScreen';
import { AchievementsHubScreen } from '@/screens/tracker/AchievementsHubScreen';
import { HelpSupportScreen } from '@/screens/tracker/HelpSupportScreen';
import { AboutScreen } from '@/screens/tracker/AboutScreen';
import { UpgradeScreen } from '@/screens/tracker/UpgradeScreen';
import { ConnectedAppsScreen } from '@/screens/tracker/ConnectedAppsScreen';
import { PrivacySettingsScreen } from '@/screens/tracker/PrivacySettingsScreen';
import { RunDetailScreen } from '@/screens/tracker/RunDetailScreen';
import { TrackerOverlays } from '@/components/tracker/TrackerOverlays';
import { StrengthDetailScreen } from '@/screens/tracker/StrengthDetailScreen';
import { OtherActivityDetailScreen } from '@/screens/tracker/OtherActivityDetailScreen';
import { LogActivityFormScreen } from '@/screens/tracker/LogActivityFormScreen';
import { FoodTab } from '@/screens/tracker/FoodTab';
import { CalorieTargetScreen } from '@/screens/tracker/CalorieTargetScreen';
import { AddFoodScreen } from '@/screens/tracker/AddFoodScreen';
import { FoodItemScreen } from '@/screens/tracker/FoodItemScreen';
import { FoodCalendarScreen } from '@/screens/tracker/FoodCalendarScreen';
import { BarcodeScanScreen } from '@/screens/tracker/BarcodeScanScreen';
import { StatsEditScreen } from '@/screens/tracker/StatsEditScreen';
import { BlockDetailScreen } from '@/screens/tracker/BlockDetailScreen';
import { YourProgramScreen } from '@/screens/tracker/YourProgramScreen';
import { RunProgramScreen } from '@/screens/tracker/RunProgramScreen';
import { RepeatWorkoutScreen } from '@/screens/tracker/RepeatWorkoutScreen';

const Stack = createNativeStackNavigator<TrackerStackParamList>();

// Switching tabs resets the stack to the chosen tab, which the stack would
// otherwise animate like a pushed page (sliding in from the right, even when
// going "back" to Home). Tab roots crossfade quickly instead — it reads as a
// tab switch, and the identical tab bar on each screen stays visually steady.
const TAB_ROOT_OPTIONS = { animation: 'fade', animationDuration: 160, gestureEnabled: false } as const;

// One flat stack for the new Tracker design — see plan: the source has no nested
// tab navigators, and most of the old design's separate routes are in-screen
// sheets/overlays here instead, so the route list shrinks to 8. Each of the 4
// tab-root screens renders its own TrackerTabBar; "switching tabs" resets the
// stack to just that screen (see TrackerTabBar).
export function TrackerNavigator() {
  return (
    <View style={{ flex: 1 }}>
    <Stack.Navigator initialRouteName="HomeTab" screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="HomeTab" component={HomeTab} options={TAB_ROOT_OPTIONS} />
      <Stack.Screen name="StrengthTab" component={StrengthTab} options={TAB_ROOT_OPTIONS} />
      <Stack.Screen name="SessionOverview" component={SessionOverview} />
      <Stack.Screen name="FinishWorkout" component={FinishWorkoutScreen} />
      <Stack.Screen name="ExerciseDetail" component={ExerciseDetail} />
      <Stack.Screen name="RunningTab" component={RunningTab} options={TAB_ROOT_OPTIONS} />
      <Stack.Screen name="ViewAllOverview" component={ViewAllOverview} />
      <Stack.Screen name="AllActivities" component={AllActivities} />
      <Stack.Screen name="ActivityCalendar" component={ActivityCalendarScreen} />
      <Stack.Screen name="AccountTab" component={AccountTab} />
      <Stack.Screen name="CustomWorkout" component={CustomWorkoutScreen} />
      <Stack.Screen name="ProgramEditor" component={ProgramEditorScreen} />
      <Stack.Screen name="AnalyticsHub" component={AnalyticsHubScreen} />
      <Stack.Screen name="Progress" component={ProgressScreen} />
      <Stack.Screen name="AchievementsHub" component={AchievementsHubScreen} />
      <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
      <Stack.Screen name="About" component={AboutScreen} />
      <Stack.Screen name="Upgrade" component={UpgradeScreen} />
      <Stack.Screen name="ConnectedApps" component={ConnectedAppsScreen} />
      <Stack.Screen name="PrivacySettings" component={PrivacySettingsScreen} />
      <Stack.Screen name="RunDetail" component={RunDetailScreen} />
      <Stack.Screen name="StrengthDetail" component={StrengthDetailScreen} />
      <Stack.Screen name="OtherActivityDetail" component={OtherActivityDetailScreen} />
      <Stack.Screen name="LogActivityForm" component={LogActivityFormScreen} />
      <Stack.Screen name="FoodTab" component={FoodTab} options={TAB_ROOT_OPTIONS} />
      <Stack.Screen name="CalorieTarget" component={CalorieTargetScreen} />
      <Stack.Screen name="AddFood" component={AddFoodScreen} />
      <Stack.Screen name="FoodItem" component={FoodItemScreen} />
      <Stack.Screen name="FoodCalendar" component={FoodCalendarScreen} />
      <Stack.Screen name="BarcodeScan" component={BarcodeScanScreen} options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="StatsEdit" component={StatsEditScreen} options={{ animation: 'slide_from_bottom' }} />
      <Stack.Screen name="BlockDetail" component={BlockDetailScreen} />
      <Stack.Screen name="YourProgram" component={YourProgramScreen} />
      <Stack.Screen name="RunProgram" component={RunProgramScreen} />
      <Stack.Screen name="RepeatWorkout" component={RepeatWorkoutScreen} />
    </Stack.Navigator>
    <TrackerOverlays />
    </View>
  );
}
