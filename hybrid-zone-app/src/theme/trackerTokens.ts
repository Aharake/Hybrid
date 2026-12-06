// Design tokens for the (new, redesigned) Tracker app — an isolated palette from
// theme/tokens.ts on purpose, so nothing here can visually regress the Onboarding
// flow, which still owns that file. Font *loading* is shared (see theme/fonts.ts,
// which already registers the Inter weights used here); only family-name re-exports
// live in this file's `fonts` for a single Tracker-scoped import surface.

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extraBold: 'Inter_800ExtraBold',
} as const;

// v2 redesign palette (dark only). No pure white anywhere: #EDEDEF is the lightest.
export const colors = {
  bg: '#0a0a0b',
  card: '#141416', // default card / list row
  raised: '#1e1e21', // nav bar, round buttons, chips, secondary buttons
  line: '#2a2a2e', // 1px card borders, dividers, empty rings
  track: '#2c2c30', // progress-bar tracks
  heatEmpty: '#1c1c1f',
  heatFuture: '#222225',
  surface: '#141416',
  text: '#ededef',
  text2: '#c7c7cc',
  muted: '#8e8e93',
  subtle: '#6e6e73',
  faint: '#4a4a4e',
  ghost: '#3a3a3e',
  onLight: '#0a0a0b', // text and icons on light surfaces (white buttons, the Today card)
  neutral100: '#141416',
  neutral200: '#1e1e21',
  neutral300: '#2a2a2e',
  neutral400: '#3a3a3e',
  neutral500: '#8e8e93',
  neutral600: '#9a9aa0',
  neutral700: '#c7c7cc',
  neutral800: '#e2e2e4',
  neutral900: '#ededef',
  divider: '#2a2a2e',
  accent200: '#c7c7cc',
  strength: '#22c55e', // lifting / workouts
  running: '#3b82f6', // running
  runDim: '#1b2a44',
  protein: '#e07a6e',
  carbs: '#d9a066',
  fat: '#9aa8c7',
  water: '#38bdf8',
  sleep: '#a78bfa',
  heart: '#f87171',
  secondary: '#ededef',
  rcGoal: '#2fa84a',
  rcGoalDim: '#173322',
  rcGoalGlow: 'rgba(47,168,74,0.3)',
  rcConsistency: '#7d92a6',
  rcConsistencyDim: '#232a30',
  rcConsistencyGlow: 'rgba(125,146,166,0.3)',
  rcVolume: '#3b82f6',
  rcVolumeDim: '#1b2a44',
  rcVolumeGlow: 'rgba(59,130,246,0.3)',
  red: '#ef4444',
  green: '#22c55e',
  amber: '#f5a524',
  // accent at low alpha, for icon circles
  strengthTint: 'rgba(34,197,94,0.14)',
  runTint: 'rgba(59,130,246,0.16)',
  proteinTint: 'rgba(224,122,110,0.16)',
  amberTint: 'rgba(245,165,36,0.16)',
  segmentOn: 'rgba(255,255,255,0.14)',
  // the light "Today's workout" card
  todayCard: '#ededef',
  todayDivider: '#dadade',
  todayNum: '#e0e0e4',
} as const;

export const radius = {
  sm: 12,
  md: 18,
  lg: 26,
} as const;

export const typography = {
  kicker: {
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
    color: colors.accent200,
    marginBottom: 6,
    fontFamily: fonts.medium,
  },
  hTitle: { fontFamily: fonts.medium, fontSize: 24, color: colors.text },
  sectionTitle: { fontFamily: fonts.medium, fontSize: 16, color: colors.text },
};
