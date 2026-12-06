// Home → Stats: what each block shows, worked out from workouts, runs, Health and food.
import type { ActivityItem, WorkoutLogRecord } from './records';
import type { HealthSnapshot } from './health';
import { dayKey, startOfDay, startOfWeekMonday } from './dates';
import { estimate1RM } from './exerciseHistory';
import { groupOfExercise } from './exerciseLibrary';
import { dayStreaks } from './streak';

export type BlockId =
  | 'volume'
  | 'calories'
  | 'steps'
  | 'goal'
  | 'streak'
  | 'sleep'
  | 'avgSleep'
  | 'burned'
  | 'split'
  | 'prs'
  | 'rhr'
  | 'avgHr'
  | 'weight'
  | 'muscles'
  | 'protein'
  | 'water'
  | 'pace';
export type BlockSize = 'S' | 'M' | 'L';
export type Range = 'week' | 'month' | 'year';

export const BLOCKS: Record<BlockId, { title: string; period: string; sizes: BlockSize[]; detail?: DetailMetric }> = {
  volume: { title: 'Training volume', period: 'This week', sizes: ['M', 'L'], detail: 'volume' },
  calories: { title: 'Calories', period: 'This week', sizes: ['M', 'L'], detail: 'calories' },
  steps: { title: 'Steps', period: 'Today', sizes: ['S', 'M'] },
  goal: { title: 'Weekly goal', period: 'This week', sizes: ['S', 'M'] },
  streak: { title: 'Streak', period: 'All time', sizes: ['S', 'M'] },
  sleep: { title: 'Sleep', period: 'Last night', sizes: ['S', 'M'] },
  avgSleep: { title: 'Avg sleep', period: 'This week', sizes: ['S', 'M'] },
  burned: { title: 'Calories burned', period: 'Today', sizes: ['S', 'M'] },
  split: { title: 'Training split', period: 'This week', sizes: ['M'] },
  prs: { title: 'Personal records', period: 'All time', sizes: ['L'] },
  rhr: { title: 'Resting HR', period: 'This week', sizes: ['S', 'M'] },
  avgHr: { title: 'Heart rate', period: 'Latest', sizes: ['S', 'M'] },
  weight: { title: 'Body weight', period: 'This week', sizes: ['M'] },
  muscles: { title: 'Muscles trained', period: 'This week', sizes: ['M'] },
  protein: { title: 'Protein goal', period: 'Today', sizes: ['S', 'M'], detail: 'protein' },
  water: { title: 'Water', period: 'Today', sizes: ['S', 'M'], detail: 'water' },
  pace: { title: 'Avg pace', period: 'Last 30 days', sizes: ['S', 'M'] },
};

export const DEFAULT_LAYOUT: { id: BlockId; size: BlockSize }[] = [
  { id: 'volume', size: 'L' },
  { id: 'calories', size: 'L' },
  { id: 'steps', size: 'S' },
  { id: 'goal', size: 'S' },
  { id: 'streak', size: 'S' },
  { id: 'sleep', size: 'S' },
  { id: 'avgSleep', size: 'S' },
  { id: 'burned', size: 'S' },
  { id: 'split', size: 'M' },
  { id: 'prs', size: 'L' },
  { id: 'rhr', size: 'S' },
  { id: 'avgHr', size: 'S' },
];

export function periodLabel(range: Range): string {
  return range === 'week' ? 'This week' : range === 'month' ? 'This month' : 'This year';
}

export interface Bucket {
  start: number;
  end: number;
  label: string;
}

const DAY = 86_400_000;
const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MON = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export function rangeBuckets(range: Range, now: number): { start: number; end: number; prevStart: number; buckets: Bucket[] } {
  if (range === 'week') {
    const start = startOfWeekMonday(now);
    const buckets = Array.from({ length: 7 }, (_, i) => ({ start: start + i * DAY, end: start + (i + 1) * DAY, label: DOW[i] }));
    return { start, end: start + 7 * DAY, prevStart: start - 7 * DAY, buckets };
  }
  const d = new Date(now);
  if (range === 'month') {
    const start = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
    const prevStart = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime();
    const buckets: Bucket[] = [];
    for (let s = start, i = 1; s < end; s += 7 * DAY, i++) buckets.push({ start: s, end: Math.min(end, s + 7 * DAY), label: `W${i}` });
    return { start, end, prevStart, buckets };
  }
  const start = new Date(d.getFullYear(), 0, 1).getTime();
  const buckets = Array.from({ length: 12 }, (_, m) => ({ start: new Date(d.getFullYear(), m, 1).getTime(), end: new Date(d.getFullYear(), m + 1, 1).getTime(), label: MON[m] }));
  return { start, end: new Date(d.getFullYear() + 1, 0, 1).getTime(), prevStart: new Date(d.getFullYear() - 1, 0, 1).getTime(), buckets };
}

const logVolume = (l: WorkoutLogRecord) => l.sets.reduce((n, s) => n + s.weight * s.reps, 0);

export interface FoodDay {
  kcal: number;
  protein: number;
  waterMl: number;
}

export interface StatsData {
  now: number;
  activities: ActivityItem[];
  workoutLogs: WorkoutLogRecord[];
  health: HealthSnapshot | null;
  food: (day: string) => FoodDay | null; // null when nothing was logged that day
  foodTarget: { kcal: number; protein: number; waterMl: number } | null;
  weights: { day: string; kg: number }[];
  plannedPerWeek: number;
  stepGoal: number;
}

export function volumeStats(d: StatsData, range: Range) {
  const { start, end, prevStart, buckets } = rangeBuckets(range, d.now);
  const prevEnd = start;
  const lifted = (a: number, b: number) => d.workoutLogs.filter((l) => l.date >= a && l.date < b).reduce((n, l) => n + logVolume(l), 0);
  const ran = (a: number, b: number) => d.activities.filter((x) => x.type === 'running' && x.runStats && x.date >= a && x.date < b).reduce((n, x) => n + (x.runStats?.distance ?? 0), 0);
  const kg = lifted(start, end);
  const prevKg = lifted(prevStart, prevEnd);
  const km = ran(start, end);
  const prevKm = ran(prevStart, prevEnd);
  return {
    kg,
    kgPct: prevKg > 0 ? Math.round(((kg - prevKg) / prevKg) * 100) : null,
    km,
    kmDelta: prevKm > 0 || km > 0 ? Math.round((km - prevKm) * 10) / 10 : null,
    bars: buckets.map((b) => ({ label: b.label, lift: lifted(b.start, b.end), run: ran(b.start, b.end) })),
  };
}

export function caloriesStats(d: StatsData, range: Range) {
  const { start, buckets } = rangeBuckets(range, d.now);
  const today = startOfDay(d.now);
  const days: { day: string; kcal: number }[] = [];
  for (let t = start; t <= today; t += DAY) {
    const f = d.food(dayKey(t));
    if (f && f.kcal > 0) days.push({ day: dayKey(t), kcal: f.kcal });
  }
  const goal = d.foodTarget?.kcal ?? 0;
  const onTarget = goal ? days.filter((x) => Math.abs(x.kcal - goal) <= goal * 0.1).length : 0;
  const avg = days.length ? Math.round(days.reduce((n, x) => n + x.kcal, 0) / days.length) : 0;
  const bars = buckets.map((b) => {
    const vals: number[] = [];
    for (let t = b.start; t < b.end && t <= today; t += DAY) {
      const f = d.food(dayKey(t));
      if (f && f.kcal > 0) vals.push(f.kcal);
    }
    return { label: b.label, value: vals.length ? Math.round(vals.reduce((a, c) => a + c, 0) / vals.length) : 0 };
  });
  return { avg, onTarget, logged: days.length, goal, bars };
}

export function goalStats(d: StatsData) {
  const start = startOfWeekMonday(d.now);
  const done = d.activities.filter((a) => (a.type === 'strength' || a.type === 'running') && a.date >= start).length;
  return { done, planned: Math.max(d.plannedPerWeek, 0) };
}

export function streakStats(d: StatsData) {
  const keys = new Set(d.activities.filter((a) => a.type === 'strength' || a.type === 'running').map((a) => dayKey(a.date)));
  return dayStreaks(keys, d.now);
}

export function splitStats(d: StatsData, range: Range) {
  const { start, end } = rangeBuckets(range, d.now);
  const liftMin = d.workoutLogs.filter((l) => l.date >= start && l.date < end).reduce((n, l) => n + (l.durationSec ? l.durationSec / 60 : 45), 0);
  const runMin = d.activities.filter((a) => a.type === 'running' && a.date >= start && a.date < end).reduce((n, a) => n + (a.runStats?.duration ?? 0), 0);
  const total = liftMin + runMin;
  return { liftPct: total ? Math.round((liftMin / total) * 100) : 0, runPct: total ? 100 - Math.round((liftMin / total) * 100) : 0, total };
}

export interface PrRow {
  name: string;
  value: string;
  date: number;
  isNew: boolean;
}

// Each exercise's best estimated 1-rep max (shown as the weight lifted for it), and the fastest 5K.
export function prStats(d: StatsData, fmtKg: (kg: number) => string): PrRow[] {
  const best = new Map<string, { e1rm: number; weight: number; date: number; name: string }>();
  [...d.workoutLogs]
    .sort((a, b) => a.date - b.date)
    .forEach((l) =>
      l.sets.forEach((s) => {
        if (s.reps <= 0 || s.weight <= 0) return;
        const k = s.exerciseName.toLowerCase();
        const e = estimate1RM(s.weight, s.reps);
        const cur = best.get(k);
        if (!cur || e > cur.e1rm) best.set(k, { e1rm: e, weight: s.weight, date: l.date, name: s.exerciseName });
      }),
    );
  const rows: PrRow[] = [...best.values()].map((b) => ({ name: b.name, value: fmtKg(b.weight), date: b.date, isNew: d.now - b.date < 7 * DAY }));
  let fastest: { sec: number; date: number } | null = null;
  d.activities.forEach((a) => {
    if (a.type !== 'running' || !a.runStats || a.runStats.distance < 5) return;
    const sec = ((a.runStats.duration * 60) / a.runStats.distance) * 5;
    if (!fastest || sec < fastest.sec) fastest = { sec, date: a.date };
  });
  const f = fastest as { sec: number; date: number } | null;
  if (f) {
    const m = Math.floor(f.sec / 60);
    rows.push({ name: 'Fastest 5K', value: `${m}:${String(Math.round(f.sec % 60)).padStart(2, '0')}`, date: f.date, isNew: d.now - f.date < 7 * DAY });
  }
  return rows.sort((a, b) => b.date - a.date).slice(0, 3);
}

export function muscleStats(d: StatsData, range: Range) {
  const { start, end } = rangeBuckets(range, d.now);
  const counts = new Map<string, number>();
  d.workoutLogs
    .filter((l) => l.date >= start && l.date < end)
    .forEach((l) =>
      l.sets.forEach((s) => {
        const g = groupOfExercise(s.exerciseName) ?? 'Other';
        counts.set(g, (counts.get(g) ?? 0) + 1);
      }),
    );
  const list = [...counts.entries()].map(([group, sets]) => ({ group, sets })).sort((a, b) => b.sets - a.sets);
  return { total: list.reduce((n, x) => n + x.sets, 0), list: list.slice(0, 5) };
}

export function paceStats(d: StatsData) {
  const from = d.now - 30 * DAY;
  const runs = d.activities.filter((a) => a.type === 'running' && a.runStats && a.date >= from && a.runStats.distance > 0);
  const km = runs.reduce((n, a) => n + (a.runStats?.distance ?? 0), 0);
  const min = runs.reduce((n, a) => n + (a.runStats?.duration ?? 0), 0);
  return km > 0 ? (min * 60) / km : null; // seconds per km
}

export function weightStats(d: StatsData) {
  const sorted = [...d.weights].sort((a, b) => a.day.localeCompare(b.day));
  const latest = sorted[sorted.length - 1] ?? null;
  const weekStart = dayKey(startOfWeekMonday(d.now));
  const before = [...sorted].reverse().find((w) => w.day < weekStart) ?? null;
  const weekDays = Array.from({ length: 7 }, (_, i) => dayKey(startOfWeekMonday(d.now) + i * DAY));
  return { latest, change: latest && before ? Math.round((latest.kg - before.kg) * 10) / 10 : null, week: weekDays.map((k) => sorted.find((w) => w.day === k)?.kg ?? null) };
}

/* ---------------------------------------------------------- block history */

export type DetailMetric = 'volume' | 'calories' | 'protein' | 'water';
export type DetailRange = 'W' | 'M' | '6M' | 'Y';

export interface DetailPoint {
  label: string;
  value: number;
  day?: string;
}

// One value per day (W, M) or the average per week / month (6M, Y).
export function detailSeries(d: StatsData, metric: DetailMetric, range: DetailRange): { points: DetailPoint[]; days: { day: string; value: number }[] } {
  const today = startOfDay(d.now);
  const valueOn = (t: number): number | null => {
    const k = dayKey(t);
    if (metric === 'volume') {
      const v = d.workoutLogs.filter((l) => dayKey(l.date) === k).reduce((n, l) => n + logVolume(l), 0);
      return v > 0 ? v : null;
    }
    const f = d.food(k);
    if (!f) return null;
    const v = metric === 'calories' ? f.kcal : metric === 'protein' ? f.protein : f.waterMl;
    return v > 0 ? v : null;
  };
  const spanDays = range === 'W' ? 7 : range === 'M' ? 30 : range === '6M' ? 182 : 365;
  const from = range === 'W' ? startOfWeekMonday(d.now) : today - (spanDays - 1) * DAY;
  const days: { day: string; value: number }[] = [];
  for (let t = from; t <= today; t += DAY) {
    const v = valueOn(t);
    if (v !== null) days.push({ day: dayKey(t), value: Math.round(v) });
  }
  let points: DetailPoint[];
  if (range === 'W') {
    points = Array.from({ length: 7 }, (_, i) => {
      const t = from + i * DAY;
      return { label: DOW[i], value: t <= today ? Math.round(valueOn(t) ?? 0) : 0, day: dayKey(t) };
    });
  } else if (range === 'M') {
    points = Array.from({ length: 30 }, (_, i) => {
      const t = from + i * DAY;
      return { label: i % 7 === 0 ? String(new Date(t).getDate()) : '', value: Math.round(valueOn(t) ?? 0), day: dayKey(t) };
    });
  } else {
    const step = range === '6M' ? 7 : 30;
    const n = Math.ceil(spanDays / step);
    points = Array.from({ length: n }, (_, i) => {
      const s = from + i * step * DAY;
      const vals: number[] = [];
      for (let t = s; t < s + step * DAY && t <= today; t += DAY) {
        const v = valueOn(t);
        if (v !== null) vals.push(v);
      }
      const dt = new Date(s);
      return { label: range === 'Y' ? MON[dt.getMonth()] : i % 4 === 0 ? MON[dt.getMonth()] : '', value: vals.length ? Math.round(vals.reduce((a, c) => a + c, 0) / vals.length) : 0 };
    });
  }
  return { points, days: days.reverse() };
}
