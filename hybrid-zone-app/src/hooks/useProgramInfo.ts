import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { getPreferences, savePreferences } from '@/api/preferences';
import { useTrackerStore, activeSessions, activeRuns } from '@/store/trackerStore';
import { programById, type ProgramDef, type ProgramId } from '@/engine/programs';
import { isBuiltin, weekPlan, type WeekPlan } from '@/engine/programEngine';
import { PROGRAM_DATA } from '@/engine/programData';

const WEEK = 7 * 86_400_000;

type Meta = { id: string; startedAt: number; builtWeek?: number; name?: string };

// The program picked on Workout → Change, when it started and which week was last laid
// into the schedule (account preferences).
interface ProgramStore {
  meta: Meta | null;
  loaded: boolean;
  load: () => Promise<void>;
  setMeta: (id: ProgramId, builtWeek?: number) => void;
  update: (patch: Partial<Meta>) => void;
}

export const useProgramStore = create<ProgramStore>((set, get) => ({
  meta: null,
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    set({ loaded: true });
    const prefs = await getPreferences().catch(() => null);
    if (prefs?.settings?.program) set({ meta: prefs.settings.program });
  },
  setMeta: (id, builtWeek) => {
    const meta: Meta = { id, startedAt: Date.now(), ...(builtWeek ? { builtWeek } : {}) };
    set({ meta });
    savePreferences({ settings: { program: meta } }).catch(() => {});
  },
  update: (patch) => {
    const cur = get().meta;
    if (!cur) return;
    const meta = { ...cur, ...patch };
    set({ meta });
    savePreferences({ settings: { program: meta } }).catch(() => {});
  },
}));

export function resetProgramStore(): void {
  useProgramStore.setState({ meta: null, loaded: false });
}

export interface ProgramInfo {
  def: ProgramDef | null;
  name: string;
  week: number;
  weeks: number | null;
  lifts: number;
  runs: number;
  progress: number; // 0..1 through the program
  plan: WeekPlan | null; // this week's plan, for built-in programs
  phase: string;
  deload: boolean;
}

let syncing = false;

// Name, week, phase and this week's plan of the person's current program. Also lays
// each new program week into the schedule, and repeats the last completed week after
// more than 7 days off (the programs' "missed session" rule).
export function useProgramInfo(): ProgramInfo {
  const { meta, load, update } = useProgramStore();
  const { sessions, runSessions: allRuns, programCreatedAt, workoutLogs, activities, accountLoaded, workout, applyProgramPlan } = useTrackerStore();
  const runSessions = activeRuns(allRuns);
  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const def = programById(meta?.id);
  const started = meta?.startedAt ?? programCreatedAt ?? Date.now();
  const weeks = def?.weeks ?? null;
  const rawWeek = Math.floor((Date.now() - started) / WEEK) + 1;
  const week = weeks ? Math.min(weeks, rawWeek) : rawWeek;
  const builtin = isBuiltin(meta?.id) ? (meta!.id as Parameters<typeof weekPlan>[0]) : null;
  const plan = useMemo(() => (builtin ? weekPlan(builtin, week, workoutLogs) : null), [builtin, week, workoutLogs]);

  useEffect(() => {
    if (!meta || !builtin || !accountLoaded || workout.active || syncing) return;
    // More than 7 days without training: go back to the last week that was trained.
    const trained = activities.filter((a) => (a.type === 'strength' || a.type === 'running') && a.date >= meta.startedAt).map((a) => a.date);
    const last = trained.length ? Math.max(...trained) : meta.startedAt;
    if (Date.now() - last > WEEK && rawWeek > 1) {
      const lastWeek = Math.floor((last - meta.startedAt) / WEEK) + 1;
      if (rawWeek > lastWeek) {
        update({ startedAt: meta.startedAt + (rawWeek - lastWeek) * WEEK });
        return; // the week number changes; the next run lays it in
      }
    }
    if (meta.builtWeek === week) return;
    syncing = true;
    try {
      applyProgramPlan(weekPlan(builtin, week, workoutLogs), 'sync');
      update({ builtWeek: week });
    } finally {
      syncing = false;
    }
  }, [meta, builtin, accountLoaded, workout.active, week, rawWeek, activities, workoutLogs, applyProgramPlan, update]);

  const lifts = Object.keys(activeSessions(sessions)).filter((k) => sessions[k].day !== 'Unscheduled').length;
  const runs = Object.keys(runSessions).length;
  return {
    def,
    name: meta?.name?.trim() || def?.name || 'Your program',
    week,
    weeks,
    lifts,
    runs,
    progress: weeks ? Math.min(1, week / weeks) : 0,
    plan,
    phase: plan?.phase ?? '',
    deload: plan?.deload ?? false,
  };
}

export { PROGRAM_DATA };
