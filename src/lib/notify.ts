// Local reminders: they ring even when the app is closed and there is no internet.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Alert } from '../components/Dialog';
import type { Reminder } from './routine';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

async function channels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('reminders', {
    name: 'Task reminders', importance: Notifications.AndroidImportance.HIGH, sound: 'default',
  });
  await Notifications.setNotificationChannelAsync('alarms', {
    name: 'Task alarms', importance: Notifications.AndroidImportance.MAX, sound: 'default',
    vibrationPattern: [0, 900, 500, 900, 500, 900, 500, 900],
    audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM },
  });
}

/** Explains first, then shows the phone's own permission question (it cannot be restyled). */
export async function askPermission(): Promise<void> {
  await channels(); // Android 13 asks only once a channel exists
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return;
  if (!now.canAskAgain) return Alert.alert('Reminders are off', 'Allow notifications for DoDot in your phone settings.');
  await new Promise<void>((done) => Alert.alert('Turn on reminders?', 'Your phone will ask for permission next.', [
    { text: 'Not now', style: 'cancel', onPress: () => done() },
    { text: 'Allow', onPress: () => { Notifications.requestPermissionsAsync().finally(() => done()); } },
  ]));
}

let chain: Promise<unknown> = Promise.resolve();
const inOrder = (work: () => Promise<void>) => (chain = chain.then(work).catch((e) => console.warn('Reminders:', e)));

/** Replaces every scheduled reminder with the new plan. */
export const scheduleReminders = (plan: Reminder[]) => inOrder(async () => {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await channels();
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.alarm ? `⏰ ${r.title}` : r.title, body: r.body, sound: 'default', data: { kind: r.kind ?? 'task' } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at,
        channelId: r.alarm ? 'alarms' : 'reminders', delivery: r.alarm ? 'alarmClock' : 'bestEffort',
      },
    });
  }
});

export const cancelReminders = () => inOrder(() => Notifications.cancelAllScheduledNotificationsAsync());
export const onReminderTap = (go: (kind: string) => void) =>
  Notifications.addNotificationResponseReceivedListener((r) => go(String(r.notification.request.content.data?.kind ?? 'task')));
