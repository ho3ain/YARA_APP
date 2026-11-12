import { Platform } from "react-native";

import { areLocalNotificationsActive, loadNotificationsModule } from "./notificationsRuntime";

import type { DeviceSettings } from "./types";

/** Loaded lazily so importing the settings store never pulls a native module. */
type NotificationsModule = {
  getPermissionsAsync(): Promise<{ granted?: boolean; status?: string; canAskAgain?: boolean }>;
};

async function loadNotifications(): Promise<NotificationsModule | null> {
  try {
    // The shared lazy loader: in Expo Go the gate is closed and this never
    // evaluates the module; in a Development Build it loads (and caches) it.
    return loadNotificationsModule() as unknown as NotificationsModule;
  } catch {
    // Gate-closed runtimes and any environment where the native module is
    // absent: "unknown" is the honest answer, and the UI must render that
    // instead of a guess.
    return null;
  }
}

/**
 * Readings of OS state, as opposed to preferences.
 *
 * Each probe returns the truth *or* `null`, and `null` is what makes the UI say
 * "this cannot be read on this build" instead of showing a switch whose position
 * nobody checked. The three cases that would be easy to fake are called out:
 *
 *   - notification permission: readable and reliable, so it is shown as state and
 *     an "open system settings" action, never as a toggle the app flips itself;
 *   - exact alarms / battery optimisation: Android-only and not exposed by the
 *     installed SDK surface (`expo-notifications` does not read them), so they stay
 *     `null` here and the screen offers the deep link instead of a fake answer;
 *   - biometric and Health Connect: the native modules
 *     (`expo-local-authentication`, the Health Connect SDK) are not part of this
 *     build, so availability is `false` and the UI says so plainly rather than
 *     rendering controls that would silently do nothing.
 */
async function probeNotificationPermission(): Promise<boolean | null> {
  if (Platform.OS === "web") return null;

  // TEMPORARILY DISABLED (Expo Go) — `null` is the honest "cannot be read on
  // this build" answer; the settings screen renders exactly that state.
  if (!areLocalNotificationsActive()) return null;

  const Notifications = await loadNotifications();
  if (!Notifications) return null;

  try {
    const status = await Notifications.getPermissionsAsync();
    // expo documents `granted`; `status === "granted"` is the older shape. Either
    // is accepted, and neither is guessed: no answer at all stays `null`.
    if (typeof status?.granted === "boolean") return status.granted;
    return status?.status === "granted";
  } catch {
    return null;
  }
}

export async function readDeviceSettings(): Promise<DeviceSettings> {
  const notificationsGranted = await probeNotificationPermission();

  return {
    notificationsGranted,
    exactAlarmsAllowed: null,
    batteryOptimisationIgnored: null,
    // No Health Connect / HealthKit native module is compiled into this client
    // build; `false` here is what keeps the connector screen honest.
    healthConnectorAvailable: false,
    // `expo-local-authentication` is not installed either.
    biometricAvailable: false,
  };
}

export function describeDeviceLimitation(key: keyof DeviceSettings): string {
  switch (key) {
    case "notificationsGranted":
      return "مجوز اعلان را فقط سیستم‌عامل می‌دهد؛ از همین‌جا تنظیمات دستگاه را باز می‌کنیم.";
    case "exactAlarmsAllowed":
      return "در این نسخه از برنامه وضعیت «زنگ دقیق» خوانده نمی‌شود؛ فقط می‌توان تنظیمات سیستم را باز کرد.";
    case "batteryOptimisationIgnored":
      return "وضعیت بهینه‌سازی باتری در این نسخه قابل خواندن نیست؛ برنامهٔ تنظیمات اندروید را باز کنید.";
    case "biometricAvailable":
      return "بازکردن با اثر انگشت در این نسخه از برنامه پشتیبانی نمی‌شود (ماژول native نصب نشده است).";
    case "healthConnectorAvailable":
      return "Health Connect در این نسخه از برنامه نصب نیست؛ اتصال و همگام‌سازی انجام نمی‌شود.";
    default:
      return "";
  }
}
