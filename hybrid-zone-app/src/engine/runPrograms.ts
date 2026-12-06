// Run programs (Run tab → Change): Couch to 5K, Half marathon, Full marathon and a custom
// goal. Each one lays a week of runs into the schedule; the long run grows week by week,
// every 4th week is lighter, and the last weeks taper into the race.
import type { DayLabel } from './calendar';
import { DAY_LABELS } from './calendar';
import type { RunSessionPlan } from '@/store/trackerStore';

export type RunProgramId = 'c25k' | 'half' | 'marathon' | 'custom';

export interface RunProgramDef {
  id: RunProgramId;
  name: string;
  tag: string;
  blurb: string;
  weeks: number | null;
  goalKm: number | null;
}

export const RUN_PROGRAMS: RunProgramDef[] = [
  { id: 'c25k', name: 'Couch to 5K', tag: 'Beginner · 10 weeks · 3 runs/week', blurb: 'Walk–run until you can run 5 km nonstop.', weeks: 10, goalKm: 5 },
  { id: 'half', name: 'Half marathon', tag: '12 weeks · 3 runs + 1 optional', blurb: 'From 5 km to 21.1 km. Long run grows every week.', weeks: 12, goalKm: 21.1 },
  { id: 'marathon', name: 'Full marathon', tag: '16 weeks · 3 runs + 1 optional', blurb: 'For runners who can already run 10 km.', weeks: 16, goalKm: 42.2 },
  { id: 'custom', name: 'Custom', tag: 'Pick your distance, race date and run days', blurb: 'Pick your distance, race date and run days', weeks: null, goalKm: null },
];

export function runProgramById(id: string | null | undefined): RunProgramDef | null {
  return RUN_PROGRAMS.find((p) => p.id === id) ?? null;
}

// What is saved with the account: the program, when it started and (for Custom) its setup.
export interface RunProgramMeta {
  id: string;
  startedAt: number;
  builtWeek?: number;
  goalKm?: number;
  weeks?: number;
  days?: DayLabel[];
}

export const DEFAULT_RUN_DAYS: DayLabel[] = ['Tue', 'Thu', 'Sun'];
export const OPTIONAL_RUN_DAY: DayLabel = 'Sat';
export const OPTIONAL_RUN_TYPE = 'Easy jog';

export interface RunWeek {
  week: number;
  weeks: number;
  phase: string;
  runs: Partial<Record<DayLabel, RunSessionPlan>>;
  totalKm: number; // without the optional run
  longKm: number;
  recovery: boolean;
}

interface Kind {
  type: string;
  zoneTag: string;
  zoneDetail: string;
  effort: string;
  pace: string;
  kmh: number;
}

const KINDS: Record<string, Kind> = {
  easy: { type: 'Easy run', zoneTag: 'Zone 2 · Easy', zoneDetail: 'Zone 2 (aerobic base)', effort: 'Conversational pace — you can speak in full sentences', pace: 'Easy · conversational', kmh: 10 },
  tempo: { type: 'Tempo run', zoneTag: 'Zone 3-4 · Threshold', zoneDetail: 'Zone 3-4 (lactate threshold)', effort: 'Easy warm-up, then comfortably hard blocks, then an easy cool-down', pace: 'Hard · sustainable', kmh: 11.5 },
  long: { type: 'Long run', zoneTag: 'Zone 2 · Endurance', zoneDetail: 'Zone 2 (aerobic base)', effort: 'Slow and steady — time on your feet matters more than speed', pace: 'Easy · steady', kmh: 9.5 },
  jog: { type: OPTIONAL_RUN_TYPE, zoneTag: 'Zone 2 · Recovery', zoneDetail: 'Zone 1-2 (recovery)', effort: 'Optional. Very easy, only if you feel fresh', pace: 'Very easy', kmh: 9 },
  race: { type: 'Race day', zoneTag: 'Race pace', zoneDetail: 'Race day', effort: 'Start easy, settle into your pace, and enjoy it', pace: 'Race effort', kmh: 10 },
  runwalk: { type: 'Run/walk', zoneTag: 'Zone 2 · Beginner', zoneDetail: 'Run/walk', effort: 'Alternate running and walking — the running parts get longer every week', pace: 'Run/walk intervals', kmh: 7 },
  steady: { type: 'Steady run', zoneTag: 'Zone 2 · Beginner', zoneDetail: 'Nonstop run', effort: 'Run the whole time at a pace you could chat at. Slow down rather than stop', pace: 'Easy · steady', kmh: 7.5 },
};

function mk(kind: string, km: number, detail?: string, effort?: string, minutes?: number): RunSessionPlan {
  const k = KINDS[kind];
  const distance = Math.round(km * 10) / 10;
  return {
    type: k.type,
    duration: minutes ?? Math.max(15, Math.round((distance / k.kmh) * 60)),
    distance,
    pace: k.pace,
    zoneTag: k.zoneTag,
    zoneDetail: detail ?? k.zoneDetail,
    effort: effort ?? k.effort,
  };
}

const byDay = (a: DayLabel, b: DayLabel) => DAY_LABELS.indexOf(a) - DAY_LABELS.indexOf(b);

// [run minutes, walk minutes, repeats] per week of Couch to 5K; 0 walk = one nonstop run.
const C25K: [number, number, number][] = [
  [1, 1.5, 8],
  [2, 2, 6],
  [3, 2, 5],
  [5, 2, 4],
  [8, 2, 3],
  [8, 1, 3],
  [12, 1, 2],
  [22, 0, 1],
  [26, 0, 1],
  [30, 0, 1],
];

function c25kWeek(week: number, days: DayLabel[]): RunWeek {
  const [run, walk, reps] = C25K[Math.min(C25K.length, Math.max(1, week)) - 1];
  const nonstop = walk === 0;
  const total = 10 + reps * (run + walk) - (nonstop ? 0 : walk); // 5 min warm-up and cool-down walks
  const km = Math.round(((total * 7.2) / 60) * 2) / 2;
  const fmt = (n: number) => String(n).replace('.5', '½');
  const detail = nonstop ? `${run} min nonstop` : `${reps}×(${fmt(run)} min run + ${fmt(walk)} min walk)`;
  const effort = nonstop
    ? `5 min brisk walk, ${run} minutes of running without stopping, 5 min walk to finish. Slow down rather than stop.`
    : `5 min brisk walk, then ${reps} rounds of ${fmt(run)} min running and ${fmt(walk)} min walking, then 5 min walk to finish.`;
  const runs: Partial<Record<DayLabel, RunSessionPlan>> = {};
  days.forEach((d) => {
    runs[d] = mk(nonstop ? 'steady' : 'runwalk', km, detail, effort, total);
  });
  runs[OPTIONAL_RUN_DAY] = { ...mk('jog', 2.5, 'Easy walk or jog', 'Optional. A relaxed walk or a very easy jog, only if you feel fresh', 25), paused: true };
  const phase = week <= 3 ? 'Run/walk' : week <= 7 ? 'Build' : week < 10 ? 'Nonstop' : 'Goal week';
  return { week, weeks: C25K.length, phase, runs, totalKm: Math.round(km * days.length * 10) / 10, longKm: km, recovery: false };
}

// How far the long run goes: from `start` up to `peak`, a lighter 4th week each month,
// two easy weeks and then the race.
function longRun(week: number, weeks: number, goalKm: number): { km: number; phase: string; recovery: boolean } {
  const taper = weeks >= 10 ? 2 : 1;
  const build = weeks - taper;
  const peak = goalKm >= 40 ? 32 : goalKm >= 20 ? 18 : goalKm >= 10 ? 12 : Math.max(5, Math.round(goalKm * 1.2));
  const start = Math.max(3, Math.round(peak * (goalKm >= 40 ? 0.32 : 0.35)));
  if (week >= weeks) return { km: goalKm, phase: 'Race week', recovery: false };
  if (week > build) return { km: Math.max(3, Math.round(peak * 0.6)), phase: 'Taper', recovery: false };
  const base = start + ((peak - start) * (week - 1)) / Math.max(1, build - 1);
  const recovery = week % 4 === 0 && week < build;
  const km = Math.round(recovery ? base * 0.75 : base);
  const phase = recovery ? 'Recovery week' : week <= Math.ceil(build / 3) ? 'Base' : week >= build - 1 ? 'Peak' : 'Build';
  return { km, phase, recovery };
}

export interface RunProgramConfig {
  id: string;
  weeks: number;
  goalKm: number;
  days: DayLabel[];
}

// The weeks, goal and run days of a saved program (Custom carries its own).
export function runConfig(meta: RunProgramMeta | null): RunProgramConfig | null {
  if (!meta) return null;
  const def = runProgramById(meta.id);
  if (!def) return null;
  const days = (meta.days?.length ? [...meta.days] : [...DEFAULT_RUN_DAYS]).sort(byDay);
  if (def.id === 'custom') return { id: def.id, weeks: meta.weeks ?? 8, goalKm: meta.goalKm ?? 10, days };
  return { id: def.id, weeks: def.weeks ?? 10, goalKm: def.goalKm ?? 5, days: DEFAULT_RUN_DAYS };
}

export function runWeekPlan(cfg: RunProgramConfig, weekIn: number): RunWeek {
  const week = Math.min(cfg.weeks, Math.max(1, weekIn));
  if (cfg.id === 'c25k') return c25kWeek(week, cfg.days);
  const lr = longRun(week, cfg.weeks, cfg.goalKm);
  const race = week >= cfg.weeks;
  const easyKm = race ? 4 : Math.min(12, Math.max(3, Math.round(lr.km * 0.6)));
  const days = cfg.days;
  const runs: Partial<Record<DayLabel, RunSessionPlan>> = {};
  days.forEach((d, i) => {
    if (i === days.length - 1) {
      runs[d] = race ? mk('race', cfg.goalKm, 'race day') : mk('long', lr.km, 'easy pace');
    } else if (i === 1 && days.length >= 3 && !race && lr.phase !== 'Taper' && !lr.recovery) {
      const blocks = Math.min(4, 2 + Math.floor((week - 1) / 4));
      runs[d] = mk('tempo', Math.min(12, Math.max(4, Math.round(easyKm * 1.1))), `${blocks}×8 min tempo`, `Easy warm-up, ${blocks} blocks of 8 minutes at tempo pace with 2 minutes easy between, then an easy cool-down`);
    } else {
      runs[d] = mk('easy', race ? 3 : easyKm, `~${mk('easy', race ? 3 : easyKm).duration} min`);
    }
  });
  // The optional 4th run starts switched off (Arrange turns it on).
  if (cfg.id !== 'custom') runs[OPTIONAL_RUN_DAY] = { ...mk('jog', 3, '20–30 min easy', undefined, 25), paused: true };
  const totalKm = days.reduce((n, d) => n + (runs[d]?.distance ?? 0), 0);
  return { week, weeks: cfg.weeks, phase: lr.phase, runs, totalKm: Math.round(totalKm), longKm: lr.km, recovery: lr.recovery };
}

export function isOptionalRun(plan: RunSessionPlan | undefined): boolean {
  return plan?.type === OPTIONAL_RUN_TYPE;
}
