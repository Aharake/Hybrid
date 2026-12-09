// Training reminders: one weekly local notification for each day that has a lift or a
// run in the plan, at the time picked under Account → Workout Reminders.
import { Platform } from 'react-native';
import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import { useTrackerStore, activeSessions, activeRuns } from '@/store/trackerStore';
import { DAY_LABELS, FULL_TO_DAY_LABEL, type DayLabel } from '@/engine/calendar';

const KEY = 'hyvo.reminders.v1';
const CHANNEL = 'training-reminders';
const idFor = (d: DayLabel) => `hyvo-reminder-${d}`;
// The system counts weekdays from Sunday = 1.
const WEEKDAY: Record<DayLabel, number> = { Sun: 1, Mon: 2, Tue: 3, Wed: 4, Thu: 5, Fri: 6, Sat: 7 };

export const REMINDER_HOURS = [7, 9, 12, 17, 19];
export const reminderLabel = (hour: number | null) => (hour === null ? 'Off' : `${hour}:00`);

interface ReminderStore {
  hour: number | null; // null = reminders off
  // Returns false when notifications aren't allowed, so the screen can say so.
  setHour: (hour: number | null) => Promise<boolean>;
}

export const useReminderStore = create<ReminderStore>((set) => ({
  hour: null,
  setHour: async (hour) => {
    if (hour !== null) {
      let perm = await Notifications.getPermissionsAsync();
      if (!perm.granted && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync();
      if (!perm.granted) return false;
    }
    set({ hour });
    await SecureStore.setItemAsync(KEY, hour === null ? 'off' : String(hour)).catch(() => {});
    await syncReminders();
    return true;
  },
}));

async function syncReminders(): Promise<void> {
  try {
    await Promise.all(DAY_LABELS.map((d) => Notifications.cancelScheduledNotificationAsync(idFor(d)).catch(() => {})));
    const { hour } = useReminderStore.getState();
    if (hour === null) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Training reminders', importance: Notifications.AndroidImportance.DEFAULT });
    }
    const { sessions, runSessions } = useTrackerStore.getState();
    const lifts = activeSessions(sessions);
    const runs = activeRuns(runSessions);
    for (const day of DAY_LABELS) {
      const names = Object.keys(lifts).filter((k) => FULL_TO_DAY_LABEL[lifts[k].day] === day);
      const run = runs[day];
      if (run) names.push(run.type);
      if (!names.length) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: idFor(day),
        content: { title: "Today's training", body: names.join(' + '), sound: true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: WEEKDAY[day], hour, minute: 0, channelId: CHANNEL },
      });
    }
  } catch {
    // no notification support here
  }
}

let started = false;
let timer: ReturnType<typeof setTimeout> | null = null;

export function startReminders(): void {
  if (started) return;
  started = true;
  SecureStore.getItemAsync(KEY)
    .then((v) => {
      const hour = v && v !== 'off' ? Number(v) : null;
      useReminderStore.setState({ hour: hour !== null && Number.isFinite(hour) ? hour : null });
    })
    .catch(() => {});
  // The plan changed (new week, edited program, signed out): schedule again.
  useTrackerStore.subscribe((s, prev) => {
    if (s.sessions === prev.sessions && s.runSessions === prev.runSessions) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      syncReminders();
    }, 2000);
  });
}
