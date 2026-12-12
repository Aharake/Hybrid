// Flat route list for the new Tracker design — much smaller than the old design's
// 21 routes since most of its separate screens (swap/add exercise, filters,
// run setup) became in-screen sheets/overlays here instead. All screen state
// lives in trackerStore, so every route takes no params.
export type TrackerStackParamList = {
  HomeTab: undefined;
  StrengthTab: undefined;
  SessionOverview: undefined;
  FinishWorkout: { includeUnchecked: boolean };
  ExerciseDetail: undefined;
  RunningTab: undefined;
  ViewAllOverview: undefined;
  AllActivities: undefined;
  ActivityCalendar: undefined;
  AccountTab: undefined;
  CustomWorkout: undefined;
  ProgramEditor: undefined;
  EditWorkout: { sessionKey: string };
  AnalyticsHub: undefined;
  Progress: undefined;
  AchievementsHub: undefined;
  HelpSupport: undefined;
  About: undefined;
  Upgrade: undefined;
  ConnectedApps: undefined;
  PrivacySettings: undefined;
  RunDetail: undefined;
  StrengthDetail: undefined;
  OtherActivityDetail: undefined;
  LogActivityForm: undefined;
  FoodTab: undefined;
  CalorieTarget: undefined;
  AddFood: undefined;
  FoodItem: undefined;
  FoodCalendar: undefined;
  BarcodeScan: undefined;
  StatsEdit: undefined;
  BlockDetail: undefined;
  YourProgram: undefined;
  RunProgram: undefined;
};

// Account is no longer a tab: it opens from the round "A" button on Home. Food
// joins the tabs once its screen exists.
export const TAB_ROUTES = ['HomeTab', 'StrengthTab', 'RunningTab', 'FoodTab'] as const;
export type TabRouteName = (typeof TAB_ROUTES)[number];
