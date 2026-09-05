import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import { useSettingsStore } from "@/src/app/state/settingsStore";
import { REMINDER_CHANNEL_ID, syncReminderChannel } from "@/src/lib/settings/notificationChannel";

/**
 * Local (offline-capable) reminder notifications.
 *
 * Rewritten for two reasons. First, the handler returned `shouldShowAlert`, which
 * this SDK version no longer accepts, and passed a bare `Date` as a trigger —
 * i.e. the file did not typecheck, so its behaviour was whatever the old bundle
 * happened to contain.
 *
 * Second, and this is the part the settings screens depend on: a reminder is
 * posted through a *channel* on Android and through the notification content on
 * iOS, so the two user settings that concern reminders are applied here and
 * nowhere else can apply them:
 *
 *   - `hide_medication_name` — the drug name is removed from the title and the
 *     body, and the Android channel's lock-screen visibility becomes SECRET (which
 *     is also why the same flag is written to the channel, not just to payloads);
 *   - `reminder_style` + `reminder_sound` — mapped onto channel importance,
 *     vibration and sound by `syncReminderChannel`;
 *   - `repeat_interval_minutes` — an explicit repeating follow-up, scheduled
 *     *instead of* pretending the OS will re-fire a date trigger. It is cancelled
 *     as soon as the occurrence leaves PENDING/DUE, so a taken dose stops the
 *     nagging rather than leaving a timer that keeps going.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => {
    const state = useSettingsStore.getState();
    return {
      shouldShowBanner: true,
      shouldShowList: true,
      // The sound choice is a device fact (which file the OS may play), so it
      // lives with the other local settings, not in the account row.
      shouldPlaySound: state.local.reminder_sound !== "none",
      // A loud style is the one case where the badge earns its keep: the user
      // asked for the intrusive presentation, so the icon count goes with it.
      shouldSetBadge: state.notifications.reminder_style !== "standard",
    };
  },
});

const REMINDER_ID_PREFIX = "salamat-reminder-";
const identifierFor = (occurrenceId: string) => `${REMINDER_ID_PREFIX}${occurrenceId}`;
const nudgeIdentifierFor = (occurrenceId: string) => `${REMINDER_ID_PREFIX}nudge-${occurrenceId}`;

/** Title/body for one occurrence, honouring the privacy setting. */
export function buildReminderContent(occurrence: ReminderOccurrence, hideName: boolean) {
  const medicationName = occurrence.reminder?.entity?.custom_name ?? null;

  if (hideName || !medicationName) {
    return {
      title: "یادآور",
      body: "یک یادآور برای شما زمان‌بندی شده است. برای دیدن جزئیات برنامه را باز کنید.",
    };
  }

  return {
    title: medicationName,
    body: "زمان مصرف یادآور دارویی شما فرا رسیده است.",
  };
}

export async function scheduleLocalNotificationForOccurrence(occurrence: ReminderOccurrence) {
  const settings = useSettingsStore.getState();
  const dateStr = occurrence.override_time || occurrence.due_at;
  const triggerDate = new Date(dateStr);

  if (Number.isNaN(triggerDate.getTime()) || triggerDate.getTime() <= Date.now()) {
    return;
  }

  if (Platform.OS === "android") {
    await syncReminderChannel(settings.notifications, settings.local.reminder_sound);
  }

  const content = buildReminderContent(occurrence, settings.notifications.hide_medication_name);

  await Notifications.scheduleNotificationAsync({
    content: {
      ...content,
      data: {
        entity_type: "medication",
        occurrence_id: occurrence.occurrence_id,
        deep_link: `salamat://today/reminder/${occurrence.occurrence_id}`,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
      // `channelId` is the only Android-specific field that still matters here:
      // without it the OS picks the default channel and the user's sound,
      // importance and lock-screen settings for reminders are bypassed.
      ...(Platform.OS === "android" ? { channelId: REMINDER_CHANNEL_ID } : null),
    },
    identifier: identifierFor(occurrence.occurrence_id),
  });

  await syncRepeatingNudge(occurrence, triggerDate);
}

/**
 * The follow-up nudge. A time-interval trigger repeats every N seconds until it
 * is cancelled, which is exactly the requested behaviour — so it is created only
 * while the occurrence is still pending, and `reconcile` below is what removes it.
 */
async function syncRepeatingNudge(occurrence: ReminderOccurrence, firstDue: Date) {
  const interval = useSettingsStore.getState().notifications.repeat_interval_minutes;
  const identifier = nudgeIdentifierFor(occurrence.occurrence_id);

  if (!interval || interval < 5) {
    await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined);
    return;
  }

  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined);

  const seconds = Math.max(interval * 60, firstDue.getTime() - Date.now() + 1000 > 0
    ? Math.ceil((firstDue.getTime() - Date.now() + 1000) / 1000) + interval * 60
    : interval * 60);

  await Notifications.scheduleNotificationAsync({
    content: {
      ...buildReminderContent(occurrence, useSettingsStore.getState().notifications.hide_medication_name),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      repeats: true,
      ...(Platform.OS === "android" ? { channelId: REMINDER_CHANNEL_ID } : null),
    },
    identifier,
  });
}

export async function cancelLocalNotificationForOccurrence(occurrenceId: string) {
  await Notifications.cancelScheduledNotificationAsync(identifierFor(occurrenceId)).catch(
    () => undefined,
  );
  await Notifications.cancelScheduledNotificationAsync(nudgeIdentifierFor(occurrenceId)).catch(
    () => undefined,
  );
}

export async function reconcileLocalNotifications(occurrences: ReminderOccurrence[]) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const scheduledIds = new Set(scheduled.map((item) => item.identifier));
  const kept = new Set<string>();

  for (const occurrence of occurrences) {
    const identifier = identifierFor(occurrence.occurrence_id);
    const nudge = nudgeIdentifierFor(occurrence.occurrence_id);
    const stillPending = occurrence.status === "PENDING" || occurrence.status === "DUE";

    if (!stillPending) {
      // Both the original and the repeating follow-up must go: a lone leftover
      // nudge is the notification the user cannot explain and cannot stop.
      if (scheduledIds.has(identifier) || scheduledIds.has(nudge)) {
        await cancelLocalNotificationForOccurrence(occurrence.occurrence_id);
      }
      continue;
    }

    const triggerDate = new Date(occurrence.override_time || occurrence.due_at);
    if (triggerDate.getTime() <= Date.now()) continue;

    kept.add(identifier);
    kept.add(nudge);

    if (!scheduledIds.has(identifier)) {
      await scheduleLocalNotificationForOccurrence(occurrence);
    }
  }

  // Anything the OS still holds for a reminder that is no longer pending has to
  // go, even when the occurrence itself is absent from the response: a plan
  // deleted overnight leaves a repeating nudge behind, and that is the one
  // notification the user can neither explain nor stop.
  for (const item of scheduled) {
    if (item.identifier.startsWith(REMINDER_ID_PREFIX) && !kept.has(item.identifier)) {
      await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(
        () => undefined,
      );
    }
  }
}
