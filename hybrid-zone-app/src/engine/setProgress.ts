import type { Session } from '@/engine/records';
import type { SetEntry } from '@/store/trackerStore';

// Sets done and sets in total for a workout in progress, leaving out exercises switched
// off for today. An exercise with nothing listed yet counts its planned sets.
export function setProgress(session: Session | undefined, sets: Record<string, SetEntry[]>, skipped: string[]): { done: number; total: number } {
  let done = 0;
  let total = 0;
  (session?.exercises ?? []).forEach((ex) => {
    if (skipped.includes(ex.id)) return;
    const rows = sets[ex.id] ?? [];
    done += rows.filter((r) => r.done).length;
    total += rows.length || ex.sets;
  });
  return { done, total };
}
