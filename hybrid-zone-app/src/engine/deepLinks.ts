// Links from the widgets: each one opens the screen it shows. hyvo://fuel is the Fuel tab,
// hyvo://stats and hyvo://calendar are Home's Stats and Calendar, hyvo://home is Home,
// hyvo://lift and hyvo://run start a lift or a run. A link that arrives before the app is
// signed in and ready waits for it.
import { Linking } from 'react-native';
import { createNavigationContainerRef } from '@react-navigation/native';
import { useHomeStore } from '@/store/homeStore';
import { useRootStore } from '@/store/rootStore';
import { useTrackerStore } from '@/store/trackerStore';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const navigationRef = createNavigationContainerRef<any>();

type Target = 'lift' | 'run' | 'fuel' | 'home' | 'stats' | 'calendar';
const ROUTE: Record<Target, string> = { lift: 'StrengthTab', run: 'RunningTab', fuel: 'FoodTab', home: 'HomeTab', stats: 'HomeTab', calendar: 'HomeTab' };

let pending: Target | null = null;

export function flushDeepLink(): void {
  if (!pending || !navigationRef.isReady() || useRootStore.getState().phase !== 'authenticated') return;
  const to = pending;
  pending = null;
  try {
    if (to === 'home' || to === 'stats' || to === 'calendar') useHomeStore.getState().setHomeView(to === 'home' ? 'today' : to);
    navigationRef.reset({ index: 0, routes: [{ name: ROUTE[to] }] });
  } catch {
    return; // the paywall is showing, so there is nowhere to go
  }
  const t = useTrackerStore.getState();
  // Never restart a run that's already going.
  if (to === 'run' && !t.runTrackerOpen) t.openRunTracker();
}

function handle(url: string | null): void {
  const match = url ? /^hyvo:\/\/(lift|run|fuel|home|stats|calendar)\b/.exec(url) : null;
  if (!match) return;
  pending = match[1] as Target;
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
