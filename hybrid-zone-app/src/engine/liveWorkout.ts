// The workout or run in progress, shown on the lock screen.
//
// - iPhone: a Live Activity (lock screen + Dynamic Island). During a rest, its bar
//   counts the rest down by itself, even while the app is asleep.
// - Android: an ongoing notification on the lock screen, quiet (no sound or buzz).
//
// It follows the tracker store: started when a workout or run begins, updated as
// sets are checked off / the run moves, and removed when it ends.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useTrackerStore, type TrackerStore } from '@/store/trackerStore';
import { fmtClock } from './trackerFormat';
import { fmtDistance, fmtPaceFromSecPerKm, weightValueAuto, weightUnitLabel } from './units';
import { colors } from '@/theme/trackerTokens';

type Kind = 'lift' | 'run';

interface LiveState {
  kind: Kind;
  title: string;
  subtitle: string;
  progress?: number; // 0..1
  endsAt?: number; // a countdown (rest) instead of a progress bar
  card?: { title: string; name: string; startedAt: number; line: string; done: number; total: number }; // the iPhone lock screen layout
}

const ANDROID_ID = 'hyvo-live-workout';
const ANDROID_CHANNEL = 'live-workout';

function liftState(s: TrackerStore): LiveState | null {
  const sess = s.sessions[s.activeSessionKey];
  if (!sess) return null;
  const todays = sess.exercises.filter((e) => !s.skippedExercises.includes(e.id));
  const rowsOf = (id: string) => s.sets[id] || [];
  const isComplete = (id: string) => rowsOf(id).length > 0 && rowsOf(id).every((r) => r.done);
  const totalSets = todays.reduce((n, e) => n + (rowsOf(e.id).length || e.sets), 0);
  const doneSets = todays.reduce((n, e) => n + rowsOf(e.id).filter((r) => r.done).length, 0);
  const progress = totalSets ? Math.min(1, doneSets / totalSets) : 0;

  // The exercise being worked on: the open one, else the first not finished.
  const current = todays.find((e) => s.expandedExercises.includes(e.id) && !isComplete(e.id)) ?? todays.find((e) => !isComplete(e.id));
  const base = { name: s.activeSessionKey, startedAt: s.workout.startedAt ?? 0, done: doneSets, total: totalSets };
  if (!current)
    return {
      kind: 'lift',
      title: 'All sets done',
      subtitle: `${s.activeSessionKey} · open Hyvo and tap Finish`,
      progress: 1,
      card: { ...base, title: 'All sets done', line: 'Open Hyvo and tap Finish' },
    };

  const rows = rowsOf(current.id);
  const setIdx = Math.max(0, rows.findIndex((r) => !r.done));
  const setCount = rows.length || current.sets;
  const row = rows[setIdx];
  const load = row && row.reps > 0 ? ` · ${weightValueAuto(row.weight, s.unitSystem)}${weightUnitLabel(s.unitSystem)} × ${row.reps}` : '';

  const card = { ...base, title: current.name, line: `Set ${setIdx + 1} of ${setCount}${load}` };
  if (s.restTimer.status === 'running' && s.restTimer.endsAt && s.restTimer.endsAt > Date.now()) {
    return { kind: 'lift', title: 'Resting', subtitle: `Next: ${current.name} · set ${setIdx + 1} of ${setCount}`, endsAt: s.restTimer.endsAt, card };
  }
  return { kind: 'lift', title: current.name, subtitle: `Set ${setIdx + 1} of ${setCount}${load} · ${s.activeSessionKey}`, progress, card };
}

function runState(s: TrackerStore): LiveState | null {
  if (!s.runStartedAt) return null;
  const pausedMs = s.runPausedMs + (s.runPauseStartedAt ? Date.now() - s.runPauseStartedAt : 0);
  const elapsed = Math.max(0, Math.floor((Date.now() - s.runStartedAt - pausedMs) / 1000));
  const km = s.run.distance;
  const pace = km > 0.05 ? `${fmtPaceFromSecPerKm(elapsed / km, s.unitSystem)} /${s.unitSystem === 'imperial' ? 'mi' : 'km'}` : '—';
  const progress = s.runType === 'distance' && s.distanceGoal > 0 ? Math.min(1, km / s.distanceGoal) : undefined;
  const title = fmtDistance(km, s.unitSystem, 2);
  const subtitle = `${s.runStatus === 'paused' ? 'Paused · ' : ''}${fmtClock(elapsed)} · ${pace}`;
  // No running clock on the card: it would keep counting through a pause.
  return { kind: 'run', title, subtitle, progress, card: { title, name: 'Outdoor run', startedAt: 0, line: subtitle, done: 0, total: 0 } };
}

function derive(s: TrackerStore): LiveState | null {
  if (s.runTrackerOpen && (s.runStatus === 'running' || s.runStatus === 'paused')) return runState(s);
  if (s.workout.active) return liftState(s);
  return null;
}

/* ------------------------------------------------------------------ iPhone */

// Loaded only on iOS (it's an iOS-only native module).
function liveActivity(): typeof import('expo-live-activity') | null {
  if (Platform.OS !== 'ios') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-live-activity');
  } catch {
    return null;
  }
}

let iosId: string | undefined;
let iosKind: Kind | null = null;

function iosPayload(st: LiveState) {
  const c = st.card;
  return {
    title: c ? c.title : st.title,
    // Split apart again by the lock screen view (patches/expo-live-activity).
    subtitle: c ? [st.kind, c.name, String(c.startedAt), c.line, String(c.done), String(c.total)].join('\u001f') : st.subtitle,
    progressBar: st.endsAt ? { date: st.endsAt } : st.progress !== undefined ? { progress: st.progress } : undefined,
    imageName: 'hyvo_mark',
    dynamicIslandImageName: 'hyvo_mark',
  };
}

function iosShow(st: LiveState | null): void {
  const LA = liveActivity();
  if (!LA) return;
  try {
    if (!st) {
      if (iosId) LA.stopActivity(iosId, { title: iosKind === 'run' ? 'Run finished' : 'Workout finished', subtitle: '' });
      iosId = undefined;
      iosKind = null;
      return;
    }
    if (iosId && iosKind !== st.kind) {
      LA.stopActivity(iosId, { title: 'Finished', subtitle: '' });
      iosId = undefined;
    }
    if (!iosId) {
      iosId =
        LA.startActivity(iosPayload(st), {
          backgroundColor: '#0b0b0c',
          titleColor: '#EDEDEF',
          subtitleColor: '#A1A1AA',
          progressViewTint: st.kind === 'run' ? colors.running : colors.green,
          progressViewLabelColor: '#EDEDEF',
          timerType: 'digital',
          imagePosition: 'left',
          imageAlign: 'center',
          imageSize: { width: 34, height: 38 },
          contentFit: 'contain',
          padding: { horizontal: 20, vertical: 16 },
        }) ?? undefined;
      iosKind = st.kind;
      return;
    }
    LA.updateActivity(iosId, iosPayload(st));
  } catch {
    // Live Activities switched off in Settings, or not supported (iOS < 16.2)
  }
}

/* ----------------------------------------------------------------- Android */

let androidReady: Promise<boolean> | null = null;
function androidSetup(): Promise<boolean> {
  if (!androidReady) {
    androidReady = (async () => {
      try {
        await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL, {
          name: 'Workout in progress',
          importance: Notifications.AndroidImportance.LOW,
          lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
          sound: null,
          enableVibrate: false,
          showBadge: false,
        });
        let perm = await Notifications.getPermissionsAsync();
        if (!perm.granted && perm.canAskAgain && perm.status === 'undetermined') perm = await Notifications.requestPermissionsAsync();
        return perm.granted;
      } catch {
        return false;
      }
    })();
  }
  return androidReady;
}

let androidShowing = false;
async function androidShow(st: LiveState | null): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    if (!st) {
      if (androidShowing) await Notifications.dismissNotificationAsync(ANDROID_ID);
      androidShowing = false;
      return;
    }
    if (!(await androidSetup())) return;
    const body = st.endsAt ? `${st.subtitle} · rest until ${new Date(st.endsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : st.subtitle;
    await Notifications.scheduleNotificationAsync({
      identifier: ANDROID_ID,
      content: {
        title: st.title,
        body,
        sticky: true,
        autoDismiss: false,
        sound: false,
        priority: Notifications.AndroidNotificationPriority.LOW,
        color: st.kind === 'run' ? colors.running : colors.green,
        data: { live: true },
      },
      trigger: { channelId: ANDROID_CHANNEL },
    });
    androidShowing = true;
  } catch {
    // notifications unavailable — the workout itself is unaffected
  }
}

/* -------------------------------------------------------------------- wiring */

let last: string | null = null;
let lastSentAt = 0;
let pending: ReturnType<typeof setTimeout> | null = null;

function push(st: LiveState | null): void {
  const key = st ? JSON.stringify(st) : null;
  if (key === last) return;
  last = key;
  lastSentAt = Date.now();
  iosShow(st);
  androidShow(st);
}

// Runs tick every second; the lock screen only needs a refresh every few seconds.
const MIN_GAP_MS = 3000;

function onChange(s: TrackerStore): void {
  const st = derive(s);
  const immediate = !st || st.kind === 'lift' || last === null;
  if (pending) {
    clearTimeout(pending);
    pending = null;
  }
  const wait = immediate ? 0 : Math.max(0, MIN_GAP_MS - (Date.now() - lastSentAt));
  if (wait === 0) push(st);
  else pending = setTimeout(() => push(derive(useTrackerStore.getState())), wait);
}

let started = false;
export function startLiveWorkout(): void {
  if (started) return;
  started = true;
  // With the app open, nothing pops up: the live notification only goes to the list
  // (that's how it gets onto the lock screen) and the rest timer only beeps.
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const live = n.request.identifier === ANDROID_ID;
      const rest = n.request.content.data?.rest === true;
      return { shouldShowBanner: false, shouldShowList: live, shouldPlaySound: rest, shouldSetBadge: false };
    },
  });
  useTrackerStore.subscribe((s, prev) => {
    if (
      s.workout.active !== prev.workout.active ||
      s.sets !== prev.sets ||
      s.restTimer !== prev.restTimer ||
      s.expandedExercises !== prev.expandedExercises ||
      s.skippedExercises !== prev.skippedExercises ||
      s.activeSessionKey !== prev.activeSessionKey ||
      s.runStatus !== prev.runStatus ||
      s.runTrackerOpen !== prev.runTrackerOpen ||
      s.run !== prev.run
    ) {
      onChange(s);
    }
  });
}
