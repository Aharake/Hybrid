// The built-in training programs ("Hyvo — Training Programs", Dec 2026), as data.
// One engine (programEngine.ts) turns any of them into a given week's sessions + runs.
import type { DayLabel } from './calendar';
import type { MuscleGroupKey } from './exerciseLibrary';

export type DayType = 'lift' | 'run' | 'hyrox' | 'conditioning' | 'rest';

export interface LiftSpec {
  name: string; // matches the exercise library where possible (photos, muscle tags)
  group?: MuscleGroupKey | 'Custom'; // for names the library doesn't know
  sets: number;
  reps: string; // "5", "6–8", "45 s", "40 m", "10 each leg"
  main?: boolean; // Strength: loaded from % of training max
  pct?: number; // fixed % of training max (Strength's volume bench)
  note?: string;
}

export interface RunSpec {
  type: string; // Easy Run, Tempo Run, Intervals, Long Run, Time Trial
  minutes: number;
  km: number;
  zone: 'Z2' | 'Tempo' | 'Intervals' | 'Race';
  detail: string;
  optional?: boolean;
}

export interface DaySpec {
  day: DayLabel;
  type: DayType;
  name: string;
  lifts?: LiftSpec[];
  run?: (week: number) => RunSpec | null;
  optional?: boolean;
}

export interface ProgramData {
  weeks: number;
  phases: { name: string; start: number; end: number }[];
  deloads: number[];
  days: DaySpec[];
}

const easy = (minutes: number, optional?: boolean, extra = ''): RunSpec => ({
  type: 'Easy Run',
  minutes,
  km: Math.round((minutes / 6.2) * 10) / 10,
  zone: 'Z2',
  detail: `${minutes} min easy (Z2) — you can hold a full conversation${extra}`,
  optional,
});

/* --------------------------------------------------------------- Hybrid */

const HYBRID: ProgramData = {
  weeks: 12,
  phases: [
    { name: 'Base', start: 1, end: 4 },
    { name: 'Build', start: 5, end: 8 },
    { name: 'Peak', start: 9, end: 11 },
    { name: 'Test', start: 12, end: 12 },
  ],
  deloads: [4, 8],
  days: [
    {
      day: 'Mon',
      type: 'lift',
      name: 'Lower strength',
      lifts: [
        { name: 'Barbell Back Squat', sets: 4, reps: '5', main: true },
        { name: 'RDL', sets: 3, reps: '8' },
        { name: 'Walking Lunges', sets: 3, reps: '10 each leg' },
        { name: 'Calf Raises', sets: 3, reps: '12' },
        { name: 'Plank', group: 'Custom', sets: 3, reps: '45 s' },
      ],
    },
    {
      day: 'Tue',
      type: 'run',
      name: 'Easy run',
      run: (w) => easy(w <= 3 ? 30 : w === 4 || w === 8 ? 25 : w <= 7 ? 35 : w <= 11 ? 40 : 20),
    },
    {
      day: 'Wed',
      type: 'lift',
      name: 'Upper strength',
      lifts: [
        { name: 'Barbell Bench Press', sets: 4, reps: '5', main: true },
        { name: 'Pull-Ups', sets: 4, reps: '6–8' },
        { name: 'Barbell Overhead Press', sets: 3, reps: '8' },
        { name: 'Seated Cable Row', sets: 3, reps: '10' },
        { name: 'Face Pulls', sets: 3, reps: '15' },
      ],
    },
    {
      day: 'Fri',
      type: 'run',
      name: 'Quality run',
      run: (w) => {
        if (w <= 3) return { type: 'Tempo Run', minutes: 40, km: 7, zone: 'Tempo', detail: 'Tempo 3 × 6 min (about half-marathon pace), 2 min easy jog between' };
        if (w === 4) return { type: 'Easy Run', minutes: 25, km: 4, zone: 'Z2', detail: '20 min easy (Z2), then 4 short strides' };
        if (w <= 7) return { type: 'Intervals', minutes: 40, km: 7, zone: 'Intervals', detail: '6 × 800 m at 5K pace, 90 s jog between' };
        if (w === 8) return { type: 'Tempo Run', minutes: 35, km: 6, zone: 'Tempo', detail: 'Tempo 2 × 8 min, 2 min jog between' };
        if (w <= 11) return { type: 'Intervals', minutes: 45, km: 8, zone: 'Intervals', detail: '5 × 1 km at 5K pace, 2 min jog between' };
        return { type: 'Time Trial', minutes: 35, km: 5, zone: 'Race', detail: '5K time trial — warm up well, then run it as fast as you can' };
      },
    },
    {
      day: 'Sat',
      type: 'lift',
      name: 'Full body power',
      lifts: [
        { name: 'Trap Bar Deadlift', group: 'Legs', sets: 4, reps: '4', main: true },
        { name: 'Box Jump', group: 'Legs', sets: 3, reps: '5' },
        { name: 'Incline DB Press', sets: 3, reps: '10' },
        { name: 'Single-Arm DB Row', sets: 3, reps: '10' },
        { name: "Farmer's Carry", group: 'Custom', sets: 3, reps: '40 m' },
      ],
    },
    {
      day: 'Sun',
      type: 'run',
      name: 'Long run',
      optional: true,
      run: (w) => {
        const km = w >= 5 && w <= 7 ? 8 + (w - 5) : w === 8 ? 7 : w >= 9 && w <= 11 ? 10 + (w - 9) : 0;
        return km ? { type: 'Long Run', minutes: Math.round(km * 6.5), km, zone: 'Z2', detail: `${km} km easy (Z2) — optional 6th day`, optional: true } : null;
      },
    },
  ],
};

/* ---------------------------------------------------------- Muscle gain */

const MUSCLE: ProgramData = {
  weeks: 12,
  phases: [
    { name: 'Foundation', start: 1, end: 3 },
    { name: 'Deload', start: 4, end: 4 },
    { name: 'Build', start: 5, end: 7 },
    { name: 'Deload', start: 8, end: 8 },
    { name: 'Overload', start: 9, end: 11 },
    { name: 'Deload', start: 12, end: 12 },
  ],
  deloads: [4, 8, 12],
  days: [
    {
      day: 'Mon',
      type: 'lift',
      name: 'Upper A',
      lifts: [
        { name: 'Barbell Bench Press', sets: 3, reps: '6–8' },
        { name: 'Pull-Ups', sets: 3, reps: '6–8', note: 'weighted' },
        { name: 'Shoulder Press', sets: 3, reps: '8–10', note: 'seated dumbbell' },
        { name: 'Chest-Supported Row', sets: 3, reps: '10–12' },
        { name: 'EZ-Bar Curl', sets: 2, reps: '10–12' },
        { name: 'Cable Tricep Pushdown', sets: 2, reps: '10–12' },
      ],
    },
    {
      day: 'Tue',
      type: 'lift',
      name: 'Lower A',
      lifts: [
        { name: 'Barbell Back Squat', sets: 3, reps: '6–8' },
        { name: 'RDL', sets: 3, reps: '8–10' },
        { name: 'Leg Press', sets: 3, reps: '10–12' },
        { name: 'Leg Curl', sets: 3, reps: '10–12' },
        { name: 'Standing Calf Raise', sets: 3, reps: '10–15' },
      ],
    },
    { day: 'Wed', type: 'run', name: 'Easy run', optional: true, run: () => easy(28, true, ' (optional)') },
    {
      day: 'Thu',
      type: 'lift',
      name: 'Upper B',
      lifts: [
        { name: 'Incline DB Press', sets: 3, reps: '8–12' },
        { name: 'Lat Pulldown', sets: 3, reps: '10–12' },
        { name: 'Cable Crossover', sets: 3, reps: '12–15' },
        { name: 'Single-Arm Cable Row', group: 'Back', sets: 3, reps: '12' },
        { name: 'Lateral Raises', sets: 3, reps: '15–20' },
        { name: 'Incline DB Curl', sets: 2, reps: '12' },
        { name: 'Overhead Tricep Extension', sets: 2, reps: '12' },
      ],
    },
    {
      day: 'Fri',
      type: 'lift',
      name: 'Lower B',
      lifts: [
        { name: 'Deadlift', sets: 3, reps: '5' },
        { name: 'Bulgarian Split Squat', sets: 3, reps: '8–10 each leg' },
        { name: 'Hip Thrust', sets: 3, reps: '10' },
        { name: 'Leg Extension', sets: 3, reps: '12–15' },
        { name: 'Seated Calf Raise', sets: 3, reps: '15' },
        { name: 'Hanging Leg Raise', group: 'Custom', sets: 3, reps: '12' },
      ],
    },
    { day: 'Sat', type: 'run', name: 'Easy run', optional: true, run: () => easy(28, true, ' (optional)') },
  ],
};

/* ------------------------------------------------------------- Strength */

const STRENGTH: ProgramData = {
  weeks: 10,
  phases: [
    { name: 'Volume', start: 1, end: 3 },
    { name: 'Deload', start: 4, end: 4 },
    { name: 'Intensity', start: 5, end: 8 },
    { name: 'Taper', start: 9, end: 9 },
    { name: 'Test', start: 10, end: 10 },
  ],
  deloads: [4],
  days: [
    {
      day: 'Mon',
      type: 'lift',
      name: 'Squat day',
      lifts: [
        { name: 'Barbell Back Squat', sets: 5, reps: '5', main: true },
        { name: 'Barbell Bench Press', sets: 3, reps: '8', pct: 0.65, note: 'volume' },
        { name: 'Leg Curl', sets: 3, reps: '10' },
        { name: 'Plank', group: 'Custom', sets: 3, reps: '45 s' },
      ],
    },
    {
      day: 'Tue',
      type: 'lift',
      name: 'Bench day',
      lifts: [
        { name: 'Barbell Bench Press', sets: 5, reps: '5', main: true },
        { name: 'Barbell Overhead Press', sets: 3, reps: '6', note: 'RIR 2' },
        { name: 'Barbell Row', sets: 4, reps: '8' },
        { name: 'Dips', sets: 3, reps: '8–10' },
        { name: 'Face Pulls', sets: 3, reps: '15' },
      ],
    },
    {
      day: 'Thu',
      type: 'lift',
      name: 'Deadlift day',
      lifts: [
        { name: 'Deadlift', sets: 5, reps: '5', main: true },
        { name: 'Front Squat', sets: 3, reps: '5', note: 'RIR 2' },
        { name: 'Hyperextensions', sets: 3, reps: '12' },
        { name: 'Hanging Leg Raise', group: 'Custom', sets: 3, reps: '10' },
      ],
    },
    {
      day: 'Fri',
      type: 'lift',
      name: 'Close-grip day',
      lifts: [
        { name: 'Close-Grip Bench Press', sets: 5, reps: '5', main: true, note: '80% of bench day load' },
        { name: 'Pull-Ups', sets: 4, reps: '6–8' },
        { name: 'Incline DB Press', sets: 3, reps: '10' },
        { name: 'Barbell Curl', sets: 3, reps: '10' },
        { name: 'Cable Tricep Pushdown', sets: 3, reps: '12' },
      ],
    },
  ],
};

// % of training max, sets and reps for the main lifts, week by week.
export const STRENGTH_WAVE: Record<number, { pct: number | null; sets: number; reps: string; note?: string }> = {
  1: { pct: 0.7, sets: 5, reps: '5' },
  2: { pct: 0.725, sets: 5, reps: '5' },
  3: { pct: 0.75, sets: 5, reps: '4' },
  4: { pct: 0.6, sets: 3, reps: '5' },
  5: { pct: 0.775, sets: 4, reps: '4' },
  6: { pct: 0.8, sets: 4, reps: '3' },
  7: { pct: 0.825, sets: 4, reps: '3' },
  8: { pct: 0.85, sets: 3, reps: '2' },
  9: { pct: 0.7, sets: 3, reps: '2', note: 'then 1 single at 90%' },
  10: { pct: null, sets: 1, reps: '1', note: 'Test: 60% × 5, 75% × 3, 85% × 1, 92% × 1, then attempts' },
};

/* ---------------------------------------------------------------- Hyrox */

const HYROX: ProgramData = {
  weeks: 8,
  phases: [
    { name: 'Base', start: 1, end: 3 },
    { name: 'Recovery', start: 4, end: 4 },
    { name: 'Race-specific', start: 5, end: 7 },
    { name: 'Taper + race', start: 8, end: 8 },
  ],
  deloads: [4],
  days: [
    {
      day: 'Mon',
      type: 'lift',
      name: 'Strength for Hyrox',
      lifts: [
        { name: 'Barbell Back Squat', sets: 4, reps: '6' },
        { name: 'RDL', sets: 3, reps: '8' },
        { name: 'Sled Push', group: 'Legs', sets: 4, reps: '25 m', note: 'heavy' },
        { name: 'Pull-Ups', sets: 3, reps: '8' },
        { name: "Farmer's Carry", group: 'Custom', sets: 4, reps: '50 m' },
      ],
    },
    {
      day: 'Tue',
      type: 'run',
      name: 'Run intervals',
      run: (w) => {
        if (w <= 3) return { type: 'Intervals', minutes: 40, km: 7, zone: 'Intervals', detail: '6 × 800 m at goal race pace, 90 s jog between' };
        if (w === 4) return { type: 'Intervals', minutes: 30, km: 5, zone: 'Intervals', detail: '4 × 800 m at goal race pace, 90 s jog between' };
        if (w <= 7) return { type: 'Intervals', minutes: 45, km: 8, zone: 'Intervals', detail: '5 × 1 km at goal pace minus 5 s/km, 75 s jog between' };
        return { type: 'Intervals', minutes: 30, km: 5, zone: 'Race', detail: '3 × 1 km at race pace — taper week' };
      },
    },
    {
      day: 'Wed',
      type: 'conditioning',
      name: 'Station engine',
      lifts: [
        { name: 'SkiErg', group: 'Custom', sets: 4, reps: '500 m' },
        { name: 'Rowing Machine', group: 'Custom', sets: 4, reps: '500 m' },
        { name: 'Wall Ball', group: 'Custom', sets: 4, reps: '20' },
        { name: 'Burpee Broad Jump', group: 'Custom', sets: 4, reps: '20 m', note: '2 min rest between rounds' },
      ],
    },
    {
      day: 'Thu',
      type: 'run',
      name: 'Easy run',
      run: (w) => easy(w === 4 ? 25 : w === 8 ? 20 : 35, false, ', then mobility'),
    },
    {
      day: 'Sat',
      type: 'hyrox',
      name: 'Compromised running',
      lifts: [
        { name: '1 km Run', group: 'Custom', sets: 4, reps: '1 km', note: 'straight into the station' },
        { name: 'Hyrox Station', group: 'Custom', sets: 4, reps: 'half distance', note: 'rotate the 8 stations' },
      ],
    },
  ],
};

/* ------------------------------------------------------------- Fat loss */

const FAT_LOSS: ProgramData = {
  weeks: 8,
  phases: [
    { name: 'Weeks 1–3', start: 1, end: 3 },
    { name: 'Lighter week', start: 4, end: 4 },
    { name: 'Weeks 5–8', start: 5, end: 8 },
  ],
  deloads: [4],
  days: [
    {
      day: 'Mon',
      type: 'lift',
      name: 'Full body A',
      lifts: [
        { name: 'Barbell Back Squat', sets: 3, reps: '6–8' },
        { name: 'Barbell Bench Press', sets: 3, reps: '6–8' },
        { name: 'Chest-Supported Row', sets: 3, reps: '10' },
        { name: 'Walking Lunges', sets: 2, reps: '12 each leg' },
        { name: 'Plank', group: 'Custom', sets: 3, reps: '45 s' },
      ],
    },
    {
      day: 'Wed',
      type: 'lift',
      name: 'Full body B',
      lifts: [
        { name: 'RDL', sets: 3, reps: '8' },
        { name: 'Barbell Overhead Press', sets: 3, reps: '8' },
        { name: 'Lat Pulldown', sets: 3, reps: '10' },
        { name: 'Goblet Squat', sets: 2, reps: '12' },
        { name: 'Cable Crunch', group: 'Custom', sets: 3, reps: '12' },
      ],
    },
    {
      day: 'Thu',
      type: 'conditioning',
      name: 'Conditioning',
      lifts: [
        { name: 'Kettlebell Swing', group: 'Custom', sets: 10, reps: '12', note: 'EMOM 20 min — odd minutes' },
        { name: 'Burpees', group: 'Custom', sets: 10, reps: '10', note: 'EMOM — even minutes' },
      ],
    },
    {
      day: 'Fri',
      type: 'lift',
      name: 'Full body C',
      lifts: [
        { name: 'Trap Bar Deadlift', group: 'Legs', sets: 3, reps: '5' },
        { name: 'Incline DB Press', sets: 3, reps: '10' },
        { name: 'Pull-Ups', sets: 3, reps: 'AMRAP', note: 'stop at RIR 1' },
        { name: 'Leg Press', sets: 2, reps: '12' },
        { name: 'Lateral Raises', sets: 3, reps: '15' },
      ],
    },
    { day: 'Sat', type: 'run', name: 'Easy run or long walk', run: () => easy(30, false, ' — or a 45–60 min walk') },
  ],
};

export const PROGRAM_DATA: Record<'hybrid' | 'muscle_gain' | 'strength' | 'hyrox' | 'fat_loss', ProgramData> = {
  hybrid: HYBRID,
  muscle_gain: MUSCLE,
  strength: STRENGTH,
  hyrox: HYROX,
  fat_loss: FAT_LOSS,
};

// Day notes that aren't sessions of their own.
export const DAY_NOTES: Partial<Record<keyof typeof PROGRAM_DATA, Partial<Record<DayLabel, string>>>> = {
  hybrid: { Thu: 'Rest or mobility' },
  fat_loss: { Tue: 'Steps day — 10,000+ steps' },
  hyrox: { Sun: 'Rest or a 30 min walk' },
};

export const PROGRAM_DISCLAIMER = 'These are general programs for healthy adults, not medical advice. Check with a doctor first if you have an injury or a health condition.';
