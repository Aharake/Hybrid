import { useEffect } from 'react';
import { useTrackerStore } from '@/store/trackerStore';

// Drives the workout's elapsed clock and the rest countdown. It lives above the
// whole tracker (not inside the workout screen) so both keep ticking — and the
// "rest over" buzz still fires — while the workout is minimised and the person
// is on another screen. Both values come from stored timestamps, so a tick that
// is late (screen locked) just catches up.
export function WorkoutClock() {
  const workoutActive = useTrackerStore((s) => s.workout.active);
  const restRunning = useTrackerStore((s) => s.restTimer.status === 'running');
  const tickWorkout = useTrackerStore((s) => s.tickWorkout);
  const tickRestTimer = useTrackerStore((s) => s.tickRestTimer);

  useEffect(() => {
    if (!workoutActive) return;
    const id = setInterval(tickWorkout, 1000);
    return () => clearInterval(id);
  }, [workoutActive, tickWorkout]);

  useEffect(() => {
    if (!restRunning) return;
    const id = setInterval(tickRestTimer, 1000);
    return () => clearInterval(id);
  }, [restRunning, tickRestTimer]);

  return null;
}
