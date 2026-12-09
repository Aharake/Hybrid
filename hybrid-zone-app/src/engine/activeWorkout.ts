// An unfinished workout or run is written to the phone as it happens, so closing the app
// (or the system killing it) doesn't lose it. It comes back on the next launch with the
// clock still going, and stays until the person finishes or discards it.
import { AppState } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { useTrackerStore, type TrackerStore } from '@/store/trackerStore';
import { startRunTracking } from '@/engine/locationTask';

const FILE_NAME = 'hyvo-active-workout-v1.json';
const RUN_SAVE_GAP_MS = 5000; // a run changes every second; no need to write that often

interface LiftCopy {
  sessionKey: string;
  session: TrackerStore['sessions'][string];
  startedAt: number;
  sets: TrackerStore['sets'];
  snapshotCounts: TrackerStore['workoutSnapshotCounts'];
  skippedExercises: string[];
  lastSetAt?: number | null;
  restTimer: TrackerStore['restTimer'];
}

type RunFields = 'runStartedAt' | 'runPausedMs' | 'runPauseStartedAt' | 'run' | 'runType' | 'distanceGoal' | 'intervalMeters' | 'intervalReps';
type RunCopy = Pick<TrackerStore, RunFields> & { runStatus: 'running' | 'paused' };

interface Copy {
  v: 1;
  userId: string;
  lift: LiftCopy | null;
  run: RunCopy | null;
}

let userId: string | null = null; // null = signed out, or still restoring: don't write
let timer: ReturnType<typeof setTimeout> | null = null;

function file(): File {
  return new File(Paths.document, FILE_NAME);
}

function stopTimer(): void {
  if (timer) clearTimeout(timer);
  timer = null;
}

function remove(): void {
  try {
    const f = file();
    if (f.exists) f.delete();
  } catch {
    // nothing to remove
  }
}

function read(): Copy | null {
  try {
    const f = file();
    return f.exists ? (JSON.parse(f.textSync()) as Copy) : null;
  } catch {
    return null;
  }
}

function saveNow(): void {
  stopTimer();
  if (!userId) return;
  const s = useTrackerStore.getState();
  const session = s.sessions[s.activeSessionKey];
  const lift: LiftCopy | null =
    s.workout.active && s.workout.startedAt && session
      ? {
          sessionKey: s.activeSessionKey,
          session,
          startedAt: s.workout.startedAt,
          sets: s.sets,
          snapshotCounts: s.workoutSnapshotCounts,
          skippedExercises: s.skippedExercises,
          lastSetAt: s.lastSetAt,
          restTimer: s.restTimer,
        }
      : null;
  const run: RunCopy | null =
    s.runTrackerOpen && (s.runStatus === 'running' || s.runStatus === 'paused')
      ? {
          runStatus: s.runStatus,
          runStartedAt: s.runStartedAt,
          runPausedMs: s.runPausedMs,
          runPauseStartedAt: s.runPauseStartedAt,
          run: s.run,
          runType: s.runType,
          distanceGoal: s.distanceGoal,
          intervalMeters: s.intervalMeters,
          intervalReps: s.intervalReps,
        }
      : null;
  // Finished or discarded: nothing left to bring back.
  if (!lift && !run) {
    remove();
    return;
  }
  const copy: Copy = { v: 1, userId, lift, run };
  try {
    const f = file();
    if (!f.exists) f.create();
    f.write(JSON.stringify(copy));
  } catch {
    // disk full or similar — the workout itself carries on
  }
}

function restore(id: string): void {
  const copy = read();
  if (!copy || copy.v !== 1 || copy.userId !== id) return;
  const now = Date.now();
  const lift = copy.lift;
  if (lift) {
    const rest = lift.restTimer;
    const restLeft = rest.status === 'running' && rest.endsAt ? Math.ceil((rest.endsAt - now) / 1000) : 0;
    useTrackerStore.setState((s) => ({
      // The exact exercises the workout was started with, so every logged set still matches.
      sessions: { ...s.sessions, [lift.sessionKey]: lift.session },
      activeSessionKey: lift.sessionKey,
      sets: { ...s.sets, ...lift.sets },
      workout: { active: true, startedAt: lift.startedAt, seconds: Math.floor((now - lift.startedAt) / 1000) },
      workoutSnapshotCounts: lift.snapshotCounts,
      skippedExercises: lift.skippedExercises,
      lastSetAt: lift.lastSetAt ?? null,
      restTimer:
        rest.status !== 'running'
          ? rest
          : restLeft > 0
            ? { ...rest, remaining: restLeft }
            : { ...rest, status: 'idle' as const, remaining: rest.duration, endsAt: null },
    }));
  }
  if (copy.run) {
    useTrackerStore.setState({ ...copy.run, runTrackerOpen: true });
    // Closing the app can stop GPS updates, so ask for them again.
    startRunTracking()
      .then((ok) => {
        if (!ok) useTrackerStore.setState({ gpsIssue: 'denied' });
      })
      .catch(() => {});
  }
}

// Whose workout is being saved. Signing in brings back that account's unfinished one;
// signing out (null) deletes it.
export function setActiveWorkoutUser(next: string | null): void {
  if (!next) {
    userId = null;
    stopTimer();
    remove();
    return;
  }
  if (next === userId) return;
  userId = null;
  restore(next);
  userId = next;
  saveNow();
}

let started = false;
export function startActiveWorkoutSaver(): void {
  if (started) return;
  started = true;
  useTrackerStore.subscribe((s, prev) => {
    if (!userId) return;
    const liftChanged =
      s.workout.active !== prev.workout.active ||
      (s.workout.active &&
        (s.sets !== prev.sets ||
          s.sessions !== prev.sessions ||
          s.activeSessionKey !== prev.activeSessionKey ||
          s.skippedExercises !== prev.skippedExercises ||
          s.restTimer.status !== prev.restTimer.status ||
          s.restTimer.endsAt !== prev.restTimer.endsAt));
    if (liftChanged || s.runStatus !== prev.runStatus) saveNow();
    else if (s.runStatus === 'running' && s.run !== prev.run && !timer) timer = setTimeout(saveNow, RUN_SAVE_GAP_MS);
  });
  // Leaving the app: write the latest straight away.
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') saveNow();
  });
}
