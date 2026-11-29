// Day streaks: runs of consecutive calendar days with at least one workout or run.
// `activeKeys` holds local "YYYY-MM-DD" keys (see dayKey). Today doesn't break a
// streak until the day is over, so a streak that ran through yesterday still counts.
const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function dayStreaks(activeKeys: Set<string>, now: number = Date.now()): { current: number; best: number } {
  const d = new Date(now);
  d.setHours(12, 0, 0, 0); // midday keeps day stepping safe across DST
  if (!activeKeys.has(keyOf(d))) d.setDate(d.getDate() - 1);
  let current = 0;
  while (activeKeys.has(keyOf(d))) {
    current++;
    d.setDate(d.getDate() - 1);
  }

  const sorted = [...activeKeys].sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const k of sorted) {
    const [y, m, dd] = k.split('-').map(Number);
    if (prev) {
      const next = new Date(prev);
      next.setDate(next.getDate() + 1);
      run = keyOf(next) === k ? run + 1 : 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
    prev = new Date(y, m - 1, dd, 12);
  }
  return { current, best: Math.max(best, current) };
}
