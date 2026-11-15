// Strength progress across saved workouts: for each exercise, how much stronger
// the user is now than the first time they logged it (inside the chosen window).
// "Stronger" uses the best set's estimated 1-rep max, so lifting the same weight
// for more reps counts as progress too, not only a heavier bar.
import { estimate1RM } from './exerciseHistory';
import type { WorkoutLogRecord } from './records';

export type ProgressRange = 30 | 90 | 365 | null; // days back, null = all time

export interface ExerciseProgress {
  name: string;
  sessions: number;
  firstDate: number;
  lastDate: number;
  firstTop: number; // heaviest weight (kg) in the first session
  lastTop: number; // heaviest weight (kg) in the latest session
  first1RM: number;
  last1RM: number;
  pct: number; // % change in estimated 1RM, rounded
}

export interface ProgressSummary {
  exercises: ExerciseProgress[]; // best gain first
  avgPct: number | null; // mean change across the exercises that have 2+ sessions
  improved: number;
  held: number;
  down: number;
  workouts: number; // saved workouts inside the window
}

const DAY_MS = 86400000;

export function computeProgress(logs: WorkoutLogRecord[], range: ProgressRange, now: number = Date.now()): ProgressSummary {
  const since = range ? now - range * DAY_MS : 0;
  const inWindow = logs.filter((l) => l.date >= since).sort((a, b) => a.date - b.date);

  // name (lowercase) -> one entry per workout: the best set that day
  const byExercise = new Map<string, { name: string; points: { date: number; top: number; oneRM: number }[] }>();
  inWindow.forEach((log) => {
    const perEx = new Map<string, { name: string; top: number; oneRM: number }>();
    log.sets.forEach((s) => {
      if (!(s.weight > 0) || !(s.reps > 0)) return; // bodyweight / empty sets have nothing to compare
      const key = s.exerciseName.trim().toLowerCase();
      const cur = perEx.get(key) ?? { name: s.exerciseName.trim(), top: 0, oneRM: 0 };
      cur.top = Math.max(cur.top, s.weight);
      cur.oneRM = Math.max(cur.oneRM, estimate1RM(s.weight, s.reps));
      perEx.set(key, cur);
    });
    perEx.forEach((v, key) => {
      const entry = byExercise.get(key) ?? { name: v.name, points: [] };
      entry.points.push({ date: log.date, top: v.top, oneRM: v.oneRM });
      byExercise.set(key, entry);
    });
  });

  const exercises: ExerciseProgress[] = [];
  byExercise.forEach((e) => {
    if (e.points.length < 2) return; // one session isn't a trend yet
    const first = e.points[0];
    const last = e.points[e.points.length - 1];
    exercises.push({
      name: e.name,
      sessions: e.points.length,
      firstDate: first.date,
      lastDate: last.date,
      firstTop: first.top,
      lastTop: last.top,
      first1RM: first.oneRM,
      last1RM: last.oneRM,
      pct: Math.round(((last.oneRM - first.oneRM) / first.oneRM) * 100),
    });
  });
  exercises.sort((a, b) => b.pct - a.pct || b.sessions - a.sessions);

  const avgPct = exercises.length ? Math.round(exercises.reduce((n, e) => n + e.pct, 0) / exercises.length) : null;
  return {
    exercises,
    avgPct,
    improved: exercises.filter((e) => e.pct > 0).length,
    held: exercises.filter((e) => e.pct === 0).length,
    down: exercises.filter((e) => e.pct < 0).length,
    workouts: inWindow.length,
  };
}
