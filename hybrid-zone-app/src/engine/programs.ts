// The programs offered on Workout → Change (names, look). Their week-by-week content
// lives in programData.ts and is laid out by programEngine.ts.
import type { DayLabel } from './calendar';
import { colors } from '@/theme/trackerTokens';

export type ProgramId = 'hybrid' | 'muscle_gain' | 'strength' | 'hyrox' | 'fat_loss' | 'custom';

export interface ProgramDef {
  id: ProgramId;
  name: string;
  tag: string; // "Lift + run · 12 weeks · 5 days"
  blurb: string;
  weeks: number | null;
  accent: string;
  icon: 'dumbbell' | 'bolt' | 'trophy' | 'flame' | 'runner' | 'heart';
  split: string | null; // SPLIT_TEMPLATES key; null = build your own
  liftDays: DayLabel[];
  runDays: DayLabel[];
}

export const PROGRAMS: ProgramDef[] = [
  {
    id: 'hybrid',
    name: 'Hybrid athlete',
    tag: 'Lift + run · 12 weeks · 5 days',
    blurb: 'Stronger and fitter at once. Ends with a 5K and strength test.',
    weeks: 12,
    accent: colors.running,
    icon: 'runner',
    split: 'full_body',
    liftDays: ['Mon', 'Wed', 'Fri'],
    runDays: ['Tue', 'Sat'],
  },
  {
    id: 'muscle_gain',
    name: 'Muscle gain',
    tag: 'Hypertrophy · 12 weeks · 4 lifts + 2 optional runs',
    blurb: 'Upper/lower, every muscle twice a week.',
    weeks: 12,
    accent: colors.strength,
    icon: 'dumbbell',
    split: 'ppl_upper',
    liftDays: ['Mon', 'Tue', 'Thu', 'Fri'],
    runDays: ['Sat'],
  },
  {
    id: 'strength',
    name: 'Strength',
    tag: 'Powerlifting basics · 10 weeks · 4 days',
    blurb: 'Squat, bench, deadlift waves, ending in a 1RM test.',
    weeks: 10,
    accent: colors.text,
    icon: 'trophy',
    split: 'upper_lower',
    liftDays: ['Mon', 'Tue', 'Thu', 'Fri'],
    runDays: [],
  },
  {
    id: 'hyrox',
    name: 'Hyrox',
    tag: 'Race prep · 8 weeks · 5 days',
    blurb: 'Running on tired legs: runs, stations and race simulation.',
    weeks: 8,
    accent: colors.amber,
    icon: 'bolt',
    split: 'full_body',
    liftDays: ['Mon', 'Wed', 'Fri'],
    runDays: ['Tue', 'Sat'],
  },
  {
    id: 'fat_loss',
    name: 'Fat loss',
    tag: 'Cut · 8 weeks · 4 days',
    blurb: 'About 0.5 kg a week while keeping your muscle.',
    weeks: 8,
    accent: colors.protein,
    icon: 'flame',
    split: 'full_body',
    liftDays: ['Mon', 'Wed', 'Fri'],
    runDays: ['Sat'],
  },
  {
    id: 'custom',
    name: 'Build your own',
    tag: 'Pick your days and exercises',
    blurb: 'Your split, your schedule.',
    weeks: null,
    accent: colors.sleep,
    icon: 'heart',
    split: null,
    liftDays: [],
    runDays: [],
  },
];

export function programById(id: string | null | undefined): ProgramDef | null {
  return PROGRAMS.find((p) => p.id === id) ?? null;
}
