import * as Notifications from 'expo-notifications';
import { ReminderOccurrence } from '@/src/lib/api/endpoints/reminder';

// Note: Requires configuring Android/iOS permissions in app.json and via API for real use.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function scheduleLocalNotificationForOccurrence(occurrence: ReminderOccurrence) {
  // Use override_time if it exists, else due_at
  const dateStr = occurrence.override_time || occurrence.due_at;
  const triggerDate = new Date(dateStr);
  
  if (triggerDate.getTime() <= Date.now()) {
    // Already past
    return;
  }

  // Fallbacks depending on specific entity mapping
  const title = occurrence.reminder?.entity?.custom_name || "یادآور سلامت";
  const body = `زمان مصرف یادآور دارویی شما فرا رسیده است.`;

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: {
        entity_type: "medication",
        occurrence_id: occurrence.occurrence_id,
        deep_link: `salamat://today/reminder/${occurrence.occurrence_id}`
      },
    },
    trigger: triggerDate,
    identifier: `salamat-reminder-${occurrence.occurrence_id}`,
  });
}

export async function cancelLocalNotificationForOccurrence(occurrenceId: string) {
  await Notifications.cancelScheduledNotificationAsync(`salamat-reminder-${occurrenceId}`);
}

export async function reconcileLocalNotifications(occurrences: ReminderOccurrence[]) {
  // Gets currently scheduled notifications and cancels those that are no longer pending
  // Then schedules any pending ones that are in the future
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const scheduledIds = scheduled.map(n => n.identifier);

  for (const occurrence of occurrences) {
    const notifId = `salamat-reminder-${occurrence.occurrence_id}`;
    
    if (occurrence.status !== 'PENDING' && occurrence.status !== 'DUE') {
      if (scheduledIds.includes(notifId)) {
        await cancelLocalNotificationForOccurrence(occurrence.occurrence_id);
      }
      continue;
    }

    const dateStr = occurrence.override_time || occurrence.due_at;
    const triggerDate = new Date(dateStr);
    
    if (triggerDate.getTime() > Date.now() && !scheduledIds.includes(notifId)) {
      await scheduleLocalNotificationForOccurrence(occurrence);
    }
  }
}
