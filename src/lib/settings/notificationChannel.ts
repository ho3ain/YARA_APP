// NOTE: `expo-notifications` is NOT imported statically here — see
// notificationsRuntime.ts (its module-scope push-token auto-registration
// throws in Expo Go). The module is loaded lazily via
// `loadNotificationsModule()`.
import { Platform } from "react-native";

import { areLocalNotificationsActive, loadNotificationsModule } from "./notificationsRuntime";
import type { NotificationSettings, ReminderStyle } from "./types";

/**
 * The Android notification channel the app actually uses.
 *
 * Android gives the *channel* the sound, the importance and the lock-screen
 * behaviour — not the app, and not per message. So a sound or style setting that
 * is only applied to the outgoing payload is a setting that does nothing: it has
 * to be written to the channel, and the channel has to be re-created when the
 * user changes it. (Android will not let an app lower an existing channel's
 * importance; recreating with the same id keeps the user's own overrides, which is
 * the platform-correct behaviour rather than a bug to work around.)
 *
 * `fullscreen` is mapped to the closest thing this build can do without a native
 * module: maximum importance with the heads-up presentation. A true full-screen
 * intent (the one that lights the screen and starts an activity, like an alarm)
 * needs native code that is not part of this client, and the UI says so instead of
 * pretending the row is the same thing.
 */
export const REMINDER_CHANNEL_ID = "salamat-reminders";

/**
 * Dedicated high-importance channel for medications the patient explicitly
 * opted into "critical" reminders. A separate channel (rather than raising
 * the shared one) keeps the opt-in per-medication and lets the user tune or
 * mute critical reminders independently in system settings. It still cannot
 * bypass silent mode, Focus/DND or a revoked permission — Android owns those.
 */
export const CRITICAL_REMINDER_CHANNEL_ID = "salamat-reminders-critical";

// Only called from `syncReminderChannel`, behind the runtime gate, so the
// module load here is always allowed (and already cached by then).
const importanceFor = (style: ReminderStyle) => {
  const Notifications = loadNotificationsModule();
  switch (style) {
    case "large":
    case "fullscreen":
      return Notifications.AndroidImportance.MAX;
    case "standard":
    default:
      return Notifications.AndroidImportance.HIGH;
  }
};

export async function syncReminderChannel(
  settings: NotificationSettings,
  reminderSound: string,
): Promise<void> {
  // TEMPORARILY DISABLED (Expo Go) — no channel is created while the runtime
  // gate is closed; nothing else in the app depends on the channel existing.
  if (!areLocalNotificationsActive()) return;

  if (Platform.OS !== "android") return;

  const Notifications = loadNotificationsModule();
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
    name: "یادآوری‌های درمان",
    description: "زمان مصرف دارو، اندازه‌گیری و فعالیت‌های برنامه‌ریزی‌شده",
    importance: importanceFor(settings.reminder_style),
    // Custom sounds are not bundled in this build, so only `default` and `none`
    // are honoured; anything else the server may hold falls back to `default`
    // rather than silently pointing at a missing file.
    sound: reminderSound === "none" ? null : "default",
    // The field names are expo's channel shape, not Android's: `vibrationPattern`
    // and `enableVibrate` are separate, and muting means an empty pattern plus
    // `enableLights: false` rather than a sound the OS will look for.
    vibrationPattern: reminderSound === "none" ? [] : [250, 250, 250],
    enableVibrate: reminderSound !== "none",
    enableLights: true,
    showBadge: true,
    lockscreenVisibility: settings.hide_medication_name
      ? Notifications.AndroidNotificationVisibility.SECRET
      : Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

export async function syncCriticalReminderChannel(
  settings: NotificationSettings,
  reminderSound: string,
): Promise<void> {
  if (!areLocalNotificationsActive()) return;
  if (Platform.OS !== "android") return;

  const Notifications = loadNotificationsModule();
  await Notifications.setNotificationChannelAsync(
    CRITICAL_REMINDER_CHANNEL_ID,
    {
      name: "یادآوری‌های حیاتی درمان",
      description:
        "داروهایی که خودتان برای آن‌ها یادآوری حیاتی فعال کرده‌اید",
      // MAX is the strongest presentation this build can request; the OS
      // and the user's own channel overrides still have the final say.
      importance: Notifications.AndroidImportance.MAX,
      sound: reminderSound === "none" ? null : "default",
      vibrationPattern:
        reminderSound === "none" ? [] : [350, 200, 350, 200, 350],
      enableVibrate: reminderSound !== "none",
      enableLights: true,
      showBadge: true,
      lockscreenVisibility: settings.hide_medication_name
        ? Notifications.AndroidNotificationVisibility.SECRET
        : Notifications.AndroidNotificationVisibility.PUBLIC,
    },
  );
}

/** Whether the OS will actually show anything — never inferred by the app. */
export async function readNotificationPermission(): Promise<{
  granted: boolean;
  canAsk: boolean;
  readable: boolean;
}> {
  // TEMPORARILY DISABLED (Expo Go) — report "not readable" instead of probing
  // a module the runtime is bypassing; the settings screen already renders
  // that state honestly (no fake toggle, no crash).
  if (!areLocalNotificationsActive()) return { granted: false, canAsk: false, readable: false };

  if (Platform.OS === "web") return { granted: false, canAsk: false, readable: false };
  try {
    const status: any = await loadNotificationsModule().getPermissionsAsync();
    return {
      granted: status.granted === true,
      canAsk: status.canAskAgain !== false,
      readable: true,
    };
  } catch {
    return { granted: false, canAsk: false, readable: false };
  }
}

export async function sendTestNotification(
  settings: NotificationSettings,
): Promise<{ ok: boolean; reason?: "no_permission" | "not_supported" }> {
  // TEMPORARILY DISABLED (Expo Go) — a test notification would travel through
  // the bypassed runtime, so answer "not supported" exactly like an
  // unsupported platform does; the screen shows its standard message.
  if (!areLocalNotificationsActive()) return { ok: false, reason: "not_supported" };

  const Notifications = loadNotificationsModule();
  const permission = await readNotificationPermission();
  if (!permission.readable) return { ok: false, reason: "not_supported" };
  if (!permission.granted) return { ok: false, reason: "no_permission" };

  const hidden = settings.hide_medication_name;
  // Scheduled three seconds out rather than "posted now": `sendNotificationAsync`
  // does not exist in this SDK, and an immediate local post would not travel
  // through the channel the user is configuring — which is the whole thing this
  // button is meant to prove.
  await Notifications.scheduleNotificationAsync({
    content: {
      title: hidden ? "یادآور" : "آزمون یادآور",
      body: hidden
        ? "یک یادآور برای شما ثبت شده است."
        : "اگر این پیام را می‌بینید، کانال اعلان‌های درمان فعال است.",
      sound: settings.reminder_style === "large" ? "default" : undefined,
      data: { test: true },
    },
    trigger: {
      channelId: REMINDER_CHANNEL_ID,
      date: new Date(Date.now() + 3_000),
    },
  });

  return { ok: true };
}
