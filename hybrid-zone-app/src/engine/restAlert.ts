import { Platform, Vibration } from 'react-native';
import * as Notifications from 'expo-notifications';

// "Rest over" feedback for the workout rest timer.
//
// - A local notification, scheduled for the exact end time when the timer starts,
//   plays the beep — with the app open, in the background or with the phone locked.
//   It only works if notifications are allowed; the first rest timer asks once
//   through the normal system prompt.
// - With the app open the phone also vibrates as the countdown reaches zero.

export const REST_SOUND = 'rest_beep.wav'; // bundled by the expo-notifications plugin (app.json)
const CHANNEL = 'rest-timer';

let scheduledId: string | null = null;

export function vibrateRestOver(): void {
  // On iPhone the length is fixed (~0.4s) and the pattern only sets the gaps,
  // so this gives two distinct buzzes; Android follows the pattern exactly.
  Vibration.vibrate([0, 450, 200, 450]);
}

export async function cancelRestOver(): Promise<void> {
  const id = scheduledId;
  scheduledId = null;
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // already fired or cleared
  }
}

export async function scheduleRestOver(seconds: number): Promise<void> {
  await cancelRestOver();
  try {
    let perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain && perm.status === 'undetermined') {
      perm = await Notifications.requestPermissionsAsync();
    }
    if (!perm.granted) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Rest timer', importance: Notifications.AndroidImportance.HIGH, sound: REST_SOUND });
    }
    scheduledId = await Notifications.scheduleNotificationAsync({
      content: { title: 'Rest over', body: 'Time for your next set.', sound: REST_SOUND, data: { rest: true } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(seconds)), channelId: CHANNEL },
    });
  } catch {
    // no notification support here — the in-app buzz still works
  }
}
