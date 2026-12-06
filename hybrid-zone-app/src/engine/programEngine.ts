// Turns a program + week number into that week's sessions and runs, following the
// shared rules: deloads (~40% fewer sets, runs ~30% shorter), phase volume changes,
// Strength's % of training max, test / taper / race weeks.
import type { DayLabel } from './calendar';
import type { RunSessionPlan, WorkoutLogRecord } from './records';
import { estimate1RM } from './exerciseHistory';
import { groupOfExercise, type MuscleGroupKey } from './exerciseLibrary';
import { PROGRAM_DATA, STRENGTH_WAVE, type DaySpec, type LiftSpec, type ProgramData, type RunSpec } from './programData';

export type BuiltinProgramId = keyof typeof PROGRAM_DATA;

export interface PlannedLift {
  name: string;
  group: MuscleGroupKey | 'Custom';
  sets: number;
  reps: string;
  note: string | null; // "70% TM ≈ 85 kg", "RIR 2", "weighted"…
}

export interface PlannedSession {
  name: string;
  day: DayLabel;
  type: DaySpec['type'];
  lifts: PlannedLift[];
  minutes: number;
}

export interface WeekPlan {
  programId: BuiltinProgramId;
  week: number;
  weeks: number;
  phase: string;
  deload: boolean;
  sessions: PlannedSession[];
  runs: Partial<Record<DayLabel, RunSessionPlan>>;
  runSpecs: Partial<Record<DayLabel, RunSpec>>;
}

export function isBuiltin(id: string | null | undefined): id is BuiltinProgramId {
  return !!id && id in PROGRAM_DATA;
}

export function phaseOf(data: ProgramData, week: number): string {
  return data.phases.find((p) => week >= p.start && week <= p.end)?.name ?? '';
}

const less = (sets: number, keep: number) => Math.max(1, Math.round(sets * keep));
const round25 = (kg: number) => Math.round(kg / 2.5) * 2.5;

// Training max = 90% of the best estimated 1RM in the history for that lift.
export function trainingMax(name: string, logs: WorkoutLogRecord[]): number | null {
  const k = name.toLowerCase();
  let best = 0;
  logs.forEach((l) =>
    l.sets.forEach((s) => {
      if (s.exerciseName.toLowerCase() === k && s.reps > 0 && s.weight > 0) best = Math.max(best, estimate1RM(s.weight, s.reps));
    }),
  );
  return best > 0 ? best * 0.9 : null;
}

function planLift(id: BuiltinProgramId, data: ProgramData, week: number, day: DaySpec, spec: LiftSpec, index: number, logs: WorkoutLogRecord[]): PlannedLift | null {
  const deload = data.deloads.includes(week);
  let sets = spec.sets;
  let reps = spec.reps;
  const notes: string[] = [];
  if (spec.note) notes.push(spec.note);

  if (id === 'strength' && (spec.main || spec.pct)) {
    const wave = STRENGTH_WAVE[week] ?? STRENGTH_WAVE[1];
    let pct = spec.pct ?? wave.pct;
    if (spec.main) {
      sets = wave.sets - (spec.name === 'Deadlift' ? 1 : 0);
      reps = wave.reps;
      if (wave.note) notes.push(wave.note);
    }
    const tmName = spec.name === 'Close-Grip Bench Press' ? 'Barbell Bench Press' : spec.name;
    if (spec.name === 'Close-Grip Bench Press' && pct) pct *= 0.8;
    if (pct) {
      const tm = trainingMax(tmName, logs);
      notes.unshift(`${Math.round(pct * 1000) / 10}% TM${tm ? ` ≈ ${round25(tm * pct)} kg` : ''}`);
    }
    return { name: spec.name, group: spec.group ?? groupOfExercise(spec.name) ?? 'Custom', sets: Math.max(1, sets), reps, note: notes.join(' · ') || null };
  }

  if (id === 'muscle_gain' && !deload) {
    if (week >= 5 && week <= 7 && index < 2) sets += 1;
    if (week >= 9 && week <= 11) sets += 1;
    notes.push(week <= 3 ? 'RIR 2–3' : week <= 7 ? 'RIR 1–2' : 'RIR 0–2');
  }
  if (id === 'hybrid' && week === 12 && spec.main) {
    return { name: spec.name, group: spec.group ?? groupOfExercise(spec.name) ?? 'Custom', sets: 1, reps: '1', note: 'Test: work up to a heavy single (RIR 1) — log it as your new max' };
  }
  if (id === 'hyrox' && week === 8) sets = less(sets, 0.6); // light strength in race week
  if (id === 'hyrox' && week === 4) sets = less(sets, 0.7); // ~30% shorter
  else if (deload) sets = less(sets, 0.6);
  if (deload && id === 'muscle_gain') notes.push('RIR 3–4');

  // Hyrox Saturdays: half distance in weeks 1–3, 6 full rounds in 5–7, half simulation in week 6.
  if (id === 'hyrox' && day.type === 'hyrox') {
    if (week >= 5) {
      sets = week === 6 ? 4 : 6;
      if (spec.name === 'Hyrox Station') reps = week === 6 ? 'stations 1–4, full distance' : 'full distance';
      if (week === 6) notes.push('half simulation — timed');
    }
  }
  // Fat-loss conditioning: EMOM in weeks 1–4, then hard intervals (+1 every 2 weeks).
  if (id === 'fat_loss' && day.type === 'conditioning' && week >= 5) {
    if (index > 0) return null;
    const n = 8 + Math.floor((week - 5) / 2);
    return { name: 'Bike or Row Intervals', group: 'Custom', sets: n, reps: '1 min hard', note: '1 min easy between' };
  }
  if (id === 'hyrox' && day.type === 'conditioning' && week === 4) sets = 3;

  return { name: spec.name, group: spec.group ?? groupOfExercise(spec.name) ?? 'Custom', sets: Math.max(1, sets), reps, note: notes.join(' · ') || null };
}

function toRunPlan(r: RunSpec): RunSessionPlan {
  return {
    type: r.type,
    duration: r.minutes,
    distance: r.km,
    pace: r.zone === 'Z2' ? 'Easy (Z2)' : r.zone === 'Tempo' ? 'Tempo' : r.zone === 'Race' ? 'Race pace' : '5K pace',
    zoneTag: r.zone,
    zoneDetail: r.detail,
    effort: r.zone === 'Z2' ? 'Easy' : r.zone === 'Tempo' ? 'Moderate' : 'Hard',
  };
}

export function weekPlan(id: BuiltinProgramId, weekIn: number, logs: WorkoutLogRecord[]): WeekPlan {
  const data = PROGRAM_DATA[id];
  const week = Math.max(1, Math.min(data.weeks, weekIn));
  const deload = data.deloads.includes(week);
  const sessions: PlannedSession[] = [];
  const runs: Partial<Record<DayLabel, RunSessionPlan>> = {};
  const runSpecs: Partial<Record<DayLabel, RunSpec>> = {};

  data.days.forEach((day) => {
    if (day.type === 'run' && day.run) {
      let r = day.run(week);
      if (!r) return;
      // Deloads cut running volume by about 30% (unless the week already sets it).
      if (deload && id !== 'hybrid' && id !== 'hyrox') r = { ...r, minutes: Math.round(r.minutes * 0.7), km: Math.round(r.km * 7) / 10 };
      runs[day.day] = toRunPlan(r);
      runSpecs[day.day] = r;
      return;
    }
    if (!day.lifts) return;
    // Hyrox: no compromised running in the recovery week; race week has its own shape.
    if (id === 'hyrox' && day.type === 'hyrox' && week === 4) return;
    if (id === 'hyrox' && day.type === 'conditioning' && week === 8) return;
    if (id === 'hyrox' && day.type === 'hyrox' && week === 8) {
      sessions.push({ name: 'Race day', day: day.day, type: 'hyrox', minutes: 90, lifts: [{ name: 'Hyrox Race', group: 'Custom', sets: 1, reps: '8 × (1 km + station)', note: 'Good luck!' }] });
      return;
    }
    const lifts = day.lifts.map((l, i) => planLift(id, data, week, day, l, i, logs)).filter((x): x is PlannedLift => !!x);
    const totalSets = lifts.reduce((n, l) => n + l.sets, 0);
    sessions.push({ name: day.name, day: day.day, type: day.type, lifts, minutes: Math.max(30, Math.round(10 + totalSets * 2.6)) });
  });

  return { programId: id, week, weeks: data.weeks, phase: phaseOf(data, week), deload, sessions, runs, runSpecs };
}

// What the program asks for on one exercise this week (for the workout screen).
export function liftTarget(plan: WeekPlan | null, sessionName: string, exerciseName: string): PlannedLift | null {
  if (!plan) return null;
  const s = plan.sessions.find((x) => x.name === sessionName);
  return s?.lifts.find((l) => l.name.toLowerCase() === exerciseName.toLowerCase()) ?? null;
}

// Every session name a program can ever schedule (to know which sessions it owns).
export function programSessionNames(id: BuiltinProgramId): string[] {
  const names = PROGRAM_DATA[id].days.filter((d) => d.lifts).map((d) => d.name);
  return id === 'hyrox' ? [...names, 'Race day'] : names;
}
