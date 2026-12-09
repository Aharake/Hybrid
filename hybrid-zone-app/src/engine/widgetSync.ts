// Feeds the iPhone home-screen widgets (targets/widgets): a small JSON snapshot in the
// shared App Group, refreshed whenever workouts, runs, food or Health data change.
import { AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useTrackerStore, activeSessions, activeRuns } from '@/store/trackerStore';
import { useFoodStore } from '@/store/foodStore';
import { useHealthStore } from '@/store/healthStore';
import { dayKey, startOfDay, startOfWeekMonday } from './dates';
import { DEFAULT_WATER_ML } from './nutrition';
import { FULL_TO_DAY_LABEL, getTodayShort } from './calendar';

const APP_GROUP = 'group.com.aleveatelier.hyvo';
const DAY = 86_400_000;
const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

type Storage = { set: (k: string, v: string) => void; get: (k: string) => string | null | undefined };
type StorageClass = { new (group: string): Storage; reloadWidget: (name?: string) => void };

// What the last attempt to feed the widgets did — shown on the About screen so a problem is visible.
let status = 'not started';
export function widgetStatus(): string {
  return status;
}

function extensionStorage(): StorageClass | null {
  if (Platform.OS !== 'ios') return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if (!(globalThis as any).expo?.modules?.ExtensionStorage) status = 'the widget module is not in this build';
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@bacons/apple-targets').ExtensionStorage as StorageClass;
  } catch {
    return null;
  }
}

// Days in a row the app has been opened, for the Streak widget.
const STREAK_KEY = 'hyvo.openStreak.v1';
let streak = { count: 0, day: 0 };

async function countToday(): Promise<void> {
  const today = startOfDay(Date.now());
  if (streak.day === today) return;
  try {
    const saved = JSON.parse((await SecureStore.getItemAsync(STREAK_KEY)) ?? 'null') as typeof streak | null;
    const gap = saved ? Math.round((today - saved.day) / DAY) : null;
    streak = { count: saved && gap === 0 ? saved.count : saved && gap === 1 ? saved.count + 1 : 1, day: today };
    await SecureStore.setItemAsync(STREAK_KEY, JSON.stringify(streak));
    schedule();
  } catch {
    // the streak is only for the widget
  }
}

function snapshot() {
  const t = useTrackerStore.getState();
  const f = useFoodStore.getState();
  const h = useHealthStore.getState().snapshot;
  const now = Date.now();
  const today = startOfDay(now);
  const acts = t.activities.filter((a) => a.type === 'strength' || a.type === 'running');
  const on = (from: number, to: number, type: 'strength' | 'running') => acts.filter((a) => a.type === type && a.date >= from && a.date < to).length;

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const s = today - (6 - i) * DAY;
    return { d: LETTERS[new Date(s).getDay()], l: on(s, s + DAY, 'strength'), r: on(s, s + DAY, 'running') };
  });

  const d = new Date(now);
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const marks = Array.from({ length: days }, (_, i) => {
    const s = new Date(d.getFullYear(), d.getMonth(), i + 1).getTime();
    const l = on(s, s + DAY, 'strength') > 0;
    const r = on(s, s + DAY, 'running') > 0;
    return l && r ? 3 : l ? 1 : r ? 2 : 0;
  });

  const totals = f.totalsFor(dayKey(now));
  const target = f.target;

  const monday = startOfWeekMonday(now);
  const weekLogs = t.workoutLogs.filter((l) => l.date >= monday);
  const weekRuns = acts.filter((a) => a.type === 'running' && a.date >= monday);
  const bars = Array.from({ length: 7 }, (_, i) => {
    const s = monday + i * DAY;
    const kg = t.workoutLogs.filter((l) => l.date >= s && l.date < s + DAY).reduce((n, l) => n + l.sets.reduce((m, x) => m + x.weight * x.reps, 0), 0);
    const km = acts.filter((a) => a.type === 'running' && a.date >= s && a.date < s + DAY).reduce((n, a) => n + (a.runStats?.distance ?? 0), 0);
    return { l: Math.round(kg / 100) / 10, r: Math.round(km * 10) / 10 };
  });

  // This week against last week, for the Snapshot widget.
  const totalsBetween = (from: number, to: number) => {
    const logs = t.workoutLogs.filter((l) => l.date >= from && l.date < to);
    const runs = acts.filter((a) => a.type === 'running' && a.date >= from && a.date < to);
    const minutes = logs.reduce((n, l) => n + (l.durationSec ?? 0) / 60, 0) + runs.reduce((n, a) => n + (a.runStats?.duration ?? 0), 0);
    return {
      sessions: acts.filter((a) => a.date >= from && a.date < to).length,
      minutes: Math.round(minutes),
      kg: Math.round(logs.reduce((n, l) => n + l.sets.reduce((m, x) => m + x.weight * x.reps, 0), 0)),
      km: Math.round(runs.reduce((n, a) => n + (a.runStats?.distance ?? 0), 0) * 10) / 10,
      lifts: logs.length,
      runs: runs.length,
    };
  };

  // What's planned today, for the Quick start widget.
  const todayLabel = getTodayShort();
  const lifts = activeSessions(t.sessions);
  const liftToday = Object.keys(lifts).find((k) => FULL_TO_DAY_LABEL[lifts[k].day] === todayLabel);
  const runToday = activeRuns(t.runSessions)[todayLabel];

  return {
    v: 1,
    compare: { now: totalsBetween(monday, now + DAY), before: totalsBetween(monday - 7 * DAY, monday) },
    streak: { count: streak.count, day: Math.round(streak.day / 1000) },
    today: { title: liftToday ?? runToday?.type ?? 'Rest day', kind: liftToday ? 'lift' : runToday ? 'run' : 'rest' },
    last7,
    active7: last7.filter((x) => x.l + x.r > 0).length,
    lifts7: last7.reduce((n, x) => n + x.l, 0),
    runs7: last7.reduce((n, x) => n + x.r, 0),
    month: { name: first.toLocaleDateString('en-GB', { month: 'long' }), days, lead: (first.getDay() + 6) % 7, marks, today: d.getDate() },
    food: {
      hasTarget: !!target,
      target: target?.kcal ?? 0,
      eaten: Math.round(totals.kcal),
      p: Math.round(totals.protein),
      pt: target?.protein ?? 0,
      c: Math.round(totals.carbs),
      ct: target?.carbs ?? 0,
      f: Math.round(totals.fat),
      ft: target?.fat ?? 0,
      water: totals.waterMl,
      waterGoal: target?.waterMl ?? DEFAULT_WATER_ML,
    },
    week: {
      done: acts.filter((a) => a.date >= monday).length,
      planned: Object.keys(activeSessions(t.sessions)).length + Object.keys(activeRuns(t.runSessions)).length,
      lifts: weekLogs.length,
      runs: weekRuns.length,
      kg: Math.round(weekLogs.reduce((n, l) => n + l.sets.reduce((m, x) => m + x.weight * x.reps, 0), 0)),
      km: Math.round(weekRuns.reduce((n, a) => n + (a.runStats?.distance ?? 0), 0) * 10) / 10,
      bars,
      steps: h?.steps != null ? Math.round(h.steps) : null,
      sleepMin: h?.sleepMinutes != null ? Math.round(h.sleepMinutes) : null,
      rhr: h?.restingHeartRate ? Math.round(h.restingHeartRate) : null,
      burned: h?.activeCalories != null ? Math.round(h.activeCalories) : null,
    },
  };
}

let timer: ReturnType<typeof setTimeout> | null = null;
let last = '';

function writeNow(): void {
  timer = null;
  const Storage = extensionStorage();
  if (!Storage) return;
  if (!useTrackerStore.getState().accountLoaded) {
    if (!status.startsWith('the widget module')) status = 'waiting for your account to load';
    return;
  }
  try {
    // A stray NaN would turn into null and could blank every widget.
    const json = JSON.stringify(snapshot(), (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? 0 : v));
    if (json === last) return;
    last = json;
    const store = new Storage(APP_GROUP);
    store.set('hyvo', json);
    Storage.reloadWidget();
    const back = store.get('hyvo');
    status = back ? `saved at ${new Date().toLocaleTimeString('en-GB')}` : status.startsWith('the widget module') ? status : 'saved, but it cannot be read back (app group)';
  } catch (e) {
    // widgets are a nice-to-have — never let them break the app
    status = `error: ${e instanceof Error ? e.message : String(e)}`;
    last = '';
  }
}

function schedule(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(writeNow, 2000);
}

let started = false;
export function startWidgetSync(): void {
  if (started || Platform.OS !== 'ios') return;
  started = true;
  // The account is usually loaded before this runs, so push a first snapshot right away
  // instead of waiting for the next store change.
  schedule();
  countToday();
  useTrackerStore.subscribe((s, p) => {
    if (s.activities !== p.activities || s.sessions !== p.sessions || s.runSessions !== p.runSessions || s.accountLoaded !== p.accountLoaded) schedule();
  });
  useFoodStore.subscribe((s, p) => {
    if (s.days !== p.days || s.target !== p.target) schedule();
  });
  useHealthStore.subscribe((s, p) => {
    if (s.snapshot !== p.snapshot) schedule();
  });
  AppState.addEventListener('change', (st) => {
    if (st === 'background') writeNow();
    if (st === 'active') {
      countToday();
      useFoodStore.getState().ensure().catch(() => {});
      schedule();
    }
  });
}
