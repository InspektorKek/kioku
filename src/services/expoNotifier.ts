import * as Notifications from 'expo-notifications';

import type { Notifier } from './reminders';

export const expoNotifier: Notifier = {
  async requestPermission() {
    const { granted } = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: true, allowSound: true },
    });
    return granted;
  },
  async replaceAll(reminders) {
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const { at, title, body, badge } of reminders) {
      await Notifications.scheduleNotificationAsync({
        content: { title, body, badge, sound: true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
      });
    }
  },
  async setBadge(count) {
    await Notifications.setBadgeCountAsync(count);
  },
};
