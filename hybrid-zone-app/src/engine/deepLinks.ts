// Links from the Quick start widget: hyvo://lift opens the Lift tab, hyvo://run opens the
// run screen. A link that arrives before the app is signed in and ready waits for it.
import { Linking } from 'react-native';
import { createNavigationContainerRef } from '@react-navigation/native';
import { useRootStore } from '@/store/rootStore';
import { useTrackerStore } from '@/store/trackerStore';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const navigationRef = createNavigationContainerRef<any>();

let pending: 'lift' | 'run' | null = null;

export function flushDeepLink(): void {
  if (!pending || !navigationRef.isReady() || useRootStore.getState().phase !== 'authenticated') return;
  const to = pending;
  pending = null;
  try {
    navigationRef.reset({ index: 0, routes: [{ name: to === 'run' ? 'RunningTab' : 'StrengthTab' }] });
  } catch {
    return; // the paywall is showing, so there is nowhere to go
  }
  const t = useTrackerStore.getState();
  // Never restart a run that's already going.
  if (to === 'run' && !t.runTrackerOpen) t.openRunTracker();
}

function handle(url: string | null): void {
  const match = url ? /^hyvo:\/\/(lift|run)\b/.exec(url) : null;
  if (!match) return;
  pending = match[1] as 'lift' | 'run';
  flushDeepLink();
}

let started = false;
export function startDeepLinks(): void {
  if (started) return;
  started = true;
  Linking.getInitialURL().then(handle).catch(() => {});
  Linking.addEventListener('url', (e) => handle(e.url));
  // Signing in (or finishing the launch check) can take a moment.
  useRootStore.subscribe(() => setTimeout(flushDeepLink, 600));
}
