// Offline support: the signed-in account's program, history and settings are kept in
// a file on the phone, so the app opens and works with no connection. Anything saved
// while offline (workouts, runs, program edits, settings) is queued in the tracker
// store and sent as soon as the phone is back online or the app comes to the front.
import { AppState } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Network from 'expo-network';
import { setActiveWorkoutUser, startActiveWorkoutSaver } from '@/engine/activeWorkout';
import { useTrackerStore, type OfflineTrackerData, type TrackerStore } from '@/store/trackerStore';

export interface CachedUser {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
}

interface CacheFile {
  v: 1;
  savedAt: number;
  user: CachedUser;
  tracker: OfflineTrackerData;
}

const CACHE_NAME = 'hyvo-offline-cache-v1.json';

function cacheFile(): File {
  return new File(Paths.document, CACHE_NAME);
}

export function readOfflineCache(): CacheFile | null {
  try {
    const f = cacheFile();
    if (!f.exists) return null;
    const parsed = JSON.parse(f.textSync()) as CacheFile;
    return parsed?.v === 1 && parsed.user?.id && parsed.tracker ? parsed : null;
  } catch {
    return null;
  }
}

export function clearOfflineCache(): void {
  try {
    const f = cacheFile();
    if (f.exists) f.delete();
  } catch {
    // nothing to clear
  }
}

let user: CachedUser | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function saveNow(): void {
  saveTimer = null;
  const s = useTrackerStore.getState();
  // Only once the account's data is in the store — never overwrite a good copy
  // with the empty defaults of a store that hasn't loaded yet.
  if (!user || !s.accountLoaded) return;
  const data: CacheFile = { v: 1, savedAt: Date.now(), user, tracker: s.exportOfflineData() };
  try {
    const f = cacheFile();
    if (!f.exists) f.create();
    f.write(JSON.stringify(data));
  } catch {
    // disk full or similar — the app still works, it just won't open offline
  }
}

function scheduleSave(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 1200);
}

// The account the cache belongs to (null when signed out, which also deletes the copy).
export function setOfflineUser(next: CachedUser | null): void {
  if (!next) {
    user = null;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = null;
    clearOfflineCache();
    setActiveWorkoutUser(null);
    return;
  }
  user = { id: next.id, email: next.email, name: next.name ?? null, image: next.image ?? null };
  setActiveWorkoutUser(next.id); // brings back a workout left running when the app was closed
  scheduleSave();
}

// Fields whose change should refresh the copy on the phone.
const WATCHED: (keyof TrackerStore)[] = [
  'accountLoaded',
  'sessions',
  'runSessions',
  'programCreatedAt',
  'activeSessionKey',
  'workoutLogs',
  'cardio',
  'customExercises',
  'pendingLogs',
  'pendingCardio',
  'programDirty',
  'pendingSettings',
  'pendingMetrics',
  'enabled',
  'order',
  'unitSystem',
  'runType',
  'distanceGoal',
  'weeklyGoal',
];

let syncing = false;
async function syncWhenOnline(): Promise<void> {
  if (!user || syncing) return;
  syncing = true;
  try {
    const net = await Network.getNetworkStateAsync().catch(() => null);
    if (net && (net.isConnected === false || net.isInternetReachable === false)) return;
    const s = useTrackerStore.getState();
    // Never reached the account this launch (opened offline): load it now. Otherwise
    // just send whatever is still waiting.
    if (!s.serverSynced) await s.hydrateFromBackend();
    else await s.retryUnsynced();
  } catch {
    // still offline — the next reconnect / app open tries again
  } finally {
    syncing = false;
  }
}

let started = false;
// Called once at app start: keeps the phone's copy up to date and syncs on reconnect.
export function startOfflineSync(): void {
  if (started) return;
  started = true;
  startActiveWorkoutSaver();
  useTrackerStore.subscribe((s, prev) => {
    if (s.restTimer.duration !== prev.restTimer.duration || WATCHED.some((k) => s[k] !== prev[k])) scheduleSave();
  });
  Network.addNetworkStateListener(({ isConnected, isInternetReachable }) => {
    if (isConnected && isInternetReachable !== false) syncWhenOnline();
  });
  AppState.addEventListener('change', (state) => {
    if (state === 'active') syncWhenOnline();
    // Write straight away when leaving the app, in case it's closed from the switcher.
    if (state === 'background' && saveTimer) {
      clearTimeout(saveTimer);
      saveNow();
    }
  });
}
