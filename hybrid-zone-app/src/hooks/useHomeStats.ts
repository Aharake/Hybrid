import { useEffect, useMemo } from 'react';
import { useTrackerStore, activeSessions, activeRuns } from '@/store/trackerStore';
import { useHealthStore } from '@/store/healthStore';
import { useFoodStore } from '@/store/foodStore';
import { dayKey } from '@/engine/dates';
import { DEFAULT_WATER_ML } from '@/engine/nutrition';
import type { StatsData } from '@/engine/homeStats';

// Everything the Home stats blocks read, in one object. Loads the last year of food
// totals and body weights once.
export function useHomeStatsData(): StatsData {
  const { activities, workoutLogs, sessions, runSessions: allRuns, weeklyGoal } = useTrackerStore();
  const runSessions = useMemo(() => activeRuns(allRuns), [allRuns]);
  const health = useHealthStore((s) => s.snapshot);
  const { summary, days, target, weights, ensure, loadSummary, loadWeights } = useFoodStore();

  useEffect(() => {
    const from = dayKey(Date.now() - 370 * 86_400_000);
    const to = dayKey(Date.now());
    ensure().catch(() => {});
    loadSummary(from, to).catch(() => {});
    loadWeights(from, to).catch(() => {});
  }, [ensure, loadSummary, loadWeights]);

  return useMemo(() => {
    const food = (day: string) => {
      const d = days[day];
      if (d?.loaded) {
        const kcal = d.logs.reduce((n, l) => n + l.kcal, 0);
        const protein = d.logs.reduce((n, l) => n + l.protein, 0);
        return kcal > 0 || d.waterMl > 0 ? { kcal, protein, waterMl: d.waterMl } : null;
      }
      const s = summary[day];
      return s ? { kcal: s.kcal, protein: s.protein, waterMl: s.waterMl } : null;
    };
    return {
      now: Date.now(),
      activities,
      workoutLogs,
      health,
      food,
      foodTarget: target ? { kcal: target.kcal, protein: target.protein, waterMl: target.waterMl ?? DEFAULT_WATER_ML } : null,
      weights,
      plannedPerWeek: Object.keys(activeSessions(sessions)).length + Object.keys(runSessions).length,
      stepGoal: weeklyGoal.stepGoal || 10_000,
    };
  }, [activities, workoutLogs, health, summary, days, target, weights, sessions, runSessions, weeklyGoal]);
}
