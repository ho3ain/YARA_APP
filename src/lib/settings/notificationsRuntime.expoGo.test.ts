/**
 * Regression test — the Expo Go startup crash.
 *
 * ROOT CAUSE (2026-09-24):
 *   The `expo-notifications` main entry (`build/index.js`) re-exports
 *   `DevicePushTokenAutoRegistration.fx`, and that module calls
 *   `addPushTokenListener(...)` AT MODULE SCOPE ("a global scope device push
 *   token subscription, never cleared"). On Android inside Expo Go (SDK 53+),
 *   `addPushTokenListener` calls `warnOfExpoGoPushUsage`, which THROWS:
 *
 *     "expo-notifications: Android Push notifications (remote notifications)
 *      functionality provided by expo-notifications was removed from Expo Go
 *      with the release of SDK 53. Use a development build instead of Expo Go."
 *
 *   Therefore merely IMPORTING `expo-notifications` at app startup crashes
 *   Expo Go — before the first frame, and before any runtime gate inside our
 *   notification functions can run. That is why guarding the call sites was
 *   not enough: the crash happens during module evaluation of the import.
 *
 * THE FIX (see src/lib/settings/notificationsRuntime.ts):
 *   The app must never EVALUATE the `expo-notifications` module in Expo Go.
 *   Its only loader is `loadNotificationsModule()` — a function-scoped lazy
 *   `require` guarded by `areLocalNotificationsActive()`. No file in the
 *   startup chain may statically import `expo-notifications` again; if one
 *   does, this test fails with the exact user-facing crash.
 *
 * This file simulates Expo Go Android:
 *   - `Constants.appOwnership = "expo"` (the Expo Go signal);
 *   - the `expo-notifications` mock THROWS at module scope with the real
 *     error message, exactly like the real module does in Expo Go Android,
 *     and sets a globalThis flag so we can assert the module was never
 *     evaluated (a throwing factory alone would make the failure message
 *     ambiguous about *which* import pulled the module in).
 */

// NOTE: the jest.mock factory is HOISTED above every declaration in this
// file, so it must be fully self-contained (string literal, globalThis flag)
// — referencing an out-of-scope variable would hit the TDZ instead of
// producing the intended error.
import { Platform } from "react-native";

import {
  cancelLocalNotificationForOccurrence,
  installNotificationTapRouting,
  reconcileLocalNotifications,
  scheduleLocalNotificationForOccurrence,
} from "@/src/app/offline/localNotifications";
import {
  readNotificationPermission,
  sendTestNotification,
  syncReminderChannel,
} from "@/src/lib/settings/notificationChannel";
import { readDeviceSettings } from "@/src/lib/settings/deviceState";
import type { NotificationSettings } from "@/src/lib/settings/types";

jest.mock("expo-notifications", () => {
  (globalThis as Record<string, unknown>).__notificationsModuleEvaluated = true;
  throw new Error(
    "expo-notifications: Android Push notifications (remote notifications) " +
      "functionality provided by expo-notifications was removed from Expo Go " +
      "with the release of SDK 53. Use a development build instead of Expo Go.",
  );
});

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { appOwnership: "expo" },
}));

jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: {
    getState: () => ({
      notifications: {
        email_enabled: true,
        push_enabled: true,
        sms_enabled: false,
        category_product_news: true,
        category_health_tips: true,
        category_rewards: true,
        category_offers: true,
        hide_medication_name: false,
        reminder_style: "standard",
        repeat_interval_minutes: null,
      },
      local: { reminder_sound: "default" },
    }),
  },
}));

// The Expo Go crash is Android-specific (the warn THROWS on Android, only
// warns on iOS). Simulate the platform the user actually hit.
Object.defineProperty(Platform, "OS", { value: "android", configurable: true });

const g = globalThis as Record<string, unknown>;
const moduleEvaluated = () => g.__notificationsModuleEvaluated === true;

beforeEach(() => {
  g.__notificationsModuleEvaluated = undefined;
});

const settings: NotificationSettings = {
  email_enabled: true,
  push_enabled: true,
  sms_enabled: false,
  category_product_news: true,
  category_health_tips: true,
  category_rewards: true,
  category_offers: true,
  hide_medication_name: false,
  reminder_style: "standard",
  repeat_interval_minutes: null,
};

const occurrence = {
  occurrence_id: "o1",
  reminder_id: "r1",
  patient_id: "p1",
  due_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  status: "PENDING",
  reminder: { entity: { custom_name: "test" } },
} as never;

describe("Expo Go startup (notifications must never evaluate the native module)", () => {
  it("importing the startup chain does not evaluate expo-notifications", () => {
    // The imports above already ran; if any of them (transitively) evaluated
    // the module, the mock would have thrown the exact user-facing error.
    expect(moduleEvaluated()).toBe(false);
  });

  it("every startup entry point stays safe and degrades gracefully", async () => {
    // installNotificationTapRouting — called from useAppBootstrap at startup
    const uninstall = installNotificationTapRouting();
    expect(typeof uninstall).toBe("function");
    uninstall();

    // reminder window / today reconcile + scheduling (useNotificationWindowSync)
    await expect(reconcileLocalNotifications([occurrence])).resolves.toEqual({
      armedOccurrenceIds: [],
    });
    await expect(scheduleLocalNotificationForOccurrence(occurrence)).resolves.toBeUndefined();
    await expect(cancelLocalNotificationForOccurrence("o1")).resolves.toBeUndefined();

    // settings-store device state refresh (refreshDeviceState at bootstrap)
    const device = await readDeviceSettings();
    expect(device.notificationsGranted).toBeNull();

    // notification settings screen reads (rendered on focus)
    expect(await readNotificationPermission()).toEqual({
      granted: false,
      canAsk: false,
      readable: false,
    });
    await expect(syncReminderChannel(settings, "default")).resolves.toBeUndefined();
    await syncReminderChannel(settings, "default");
    expect(await sendTestNotification(settings)).toEqual({
      ok: false,
      reason: "not_supported",
    });

    // The whole point: none of the above may have evaluated the module.
    expect(moduleEvaluated()).toBe(false);
  });
});
