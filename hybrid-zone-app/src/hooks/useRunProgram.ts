import { useEffect, useMemo } from 'react';
import { useTrackerStore } from '@/store/trackerStore';
import { useRunProgramStore } from '@/store/runProgramStore';
import { runConfig, runProgramById, runWeekPlan, type RunProgramDef, type RunWeek } from '@/engine/runPrograms';

const WEEK = 7 * 86_400_000;

export interface RunProgramInfo {
  def: RunProgramDef | null;
  name: string;
  week: number;
  weeks: number;
  goalKm: number;
  plan: RunWeek | null; // this week's runs
  next: RunWeek | null; // the week after, for the preview
  runs: number; // runs on this week's plan, without the optional one
}

// Name, week and this week's runs of the person's run program. Also lays each new week
// into the schedule (the program's weekly runs replace the ones in the Workout program).
export function useRunProgramInfo(): RunProgramInfo {
  const { meta, load, update } = useRunProgramStore();
  const { accountLoaded, workout, applyRunPlans } = useTrackerStore();
  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const cfg = useMemo(() => runConfig(meta), [meta]);
  const rawWeek = meta ? Math.floor((Date.now() - meta.startedAt) / WEEK) + 1 : 1;
  const week = cfg ? Math.min(cfg.weeks, Math.max(1, rawWeek)) : 1;
  const plan = useMemo(() => (cfg ? runWeekPlan(cfg, week) : null), [cfg, week]);
  const next = useMemo(() => (cfg && week < cfg.weeks ? runWeekPlan(cfg, week + 1) : null), [cfg, week]);

  useEffect(() => {
    if (!meta || !plan || !accountLoaded || workout.active) return;
    if (meta.builtWeek === week) return;
    applyRunPlans(plan.runs);
    update({ builtWeek: week });
  }, [meta, plan, accountLoaded, workout.active, week, applyRunPlans, update]);

  const def = runProgramById(meta?.id);
  const runs = plan ? Object.values(plan.runs).filter((r) => r && r.type !== 'Easy jog').length : 0;
  return { def, name: def?.name ?? 'Run program', week, weeks: cfg?.weeks ?? 0, goalKm: cfg?.goalKm ?? 0, plan, next, runs };
}

