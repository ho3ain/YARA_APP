/**
 * ─────────────────────────────────────────────────────────────────────────────
 * TEMPORARILY DISABLED — Local Notification runtime gate (Expo Go)
 *
 * WHY THIS EXISTS
 *   The app must be launchable in **Expo Go** for the current development
 *   phase. A number of notification features rely on `expo-notifications`
 *   behaviour that is not (reliably) available inside Expo Go — most notably
 *   the push-related capabilities (device push tokens, push token listeners)
 *   which are only present in a Development Build. To keep the app runnable in
 *   Expo Go **without deleting any notification code**, every code path that
 *   actually talks to the native notification module is gated behind
 *   `areLocalNotificationsActive()`.
 *
 *   Nothing has been removed. Each guarded function keeps its full logic and
 *   simply returns early (a safe no-op / "not supported" fallback) while the
 *   gate is closed. The UI already knows how to render a "not supported /
 *   unreadable on this build" state, so the app degrades gracefully instead of
 *   crashing.
 *
 * HOW TO RE-ENABLE (reversible)
 *   1. To re-enable notifications inside Expo Go, flip the single boolean
 *      `LOCAL_NOTIFICATIONS_ENABLED_IN_EXPO_GO` below to `true`. No other
 *      change is required.
 *   2. When the team moves back to a **Development Build**, this gate is a
 *      no-op: `isRunningInExpoGo()` returns `false`, so every feature behaves
 *      exactly as it did before.
 *   3. To fully restore the original code, remove the `if (!...) return;`
 *      guards listed in `docs/TEMP_DISABLED_NOTIFICATIONS.md`.
 *
 *   Full inventory of disabled call sites + a step-by-step re-enable checklist
 *   lives in:  docs/TEMP_DISABLED_NOTIFICATIONS.md
 * ─────────────────────────────────────────────────────────────────────────────
 */
import Constants from "expo-constants";

/**
 * TEMPORARILY DISABLED.
 *
 * While this is `false`, local/push notification features are turned OFF
 * **inside Expo Go only**. Flip to `true` to re-enable them in Expo Go.
 * In a Development Build this flag is ignored — notifications are always on.
 */
export const LOCAL_NOTIFICATIONS_ENABLED_IN_EXPO_GO = false;

/**
 * True when the JS bundle is running inside the Expo Go shell rather than a
 * standalone / development build.
 *
 * `Constants.appOwnership === "expo"` is the canonical Expo Go signal. The
 * try/catch and optional chaining make this safe on web and in unit tests,
 * where the native `Constants` module may be undefined — in those cases we
 * report "not Expo Go" so the normal code path (and the existing test suite)
 * is unaffected.
 */
export function isRunningInExpoGo(): boolean {
  try {
    if (typeof Constants?.appOwnership === "string") {
      return Constants.appOwnership === "expo";
    }
  } catch {
    /* Constants unavailable (web / tests) — treat as not Expo Go. */
  }
  return false;
}

/**
 * The single switch every notification call site asks before touching the
 * native `expo-notifications` module.
 *
 *   - Development Build / standalone  -> always `true` (no behaviour change).
 *   - Expo Go                         -> controlled by
 *     `LOCAL_NOTIFICATIONS_ENABLED_IN_EXPO_GO` (currently `false`).
 */
export function areLocalNotificationsActive(): boolean {
  if (isRunningInExpoGo()) {
    return LOCAL_NOTIFICATIONS_ENABLED_IN_EXPO_GO;
  }
  return true;
}

/**
 * The ONLY place in the app that loads `expo-notifications`.
 *
 * WHY THIS EXISTS — root cause of the Expo Go startup crash (2026-09-24):
 *   The `expo-notifications` main entry re-exports
 *   `DevicePushTokenAutoRegistration.fx`, and that module calls
 *   `addPushTokenListener(...)` AT MODULE SCOPE ("a global scope device push
 *   token subscription, never cleared"). On Android inside Expo Go (SDK 53+),
 *   `addPushTokenListener` calls `warnOfExpoGoPushUsage`, which THROWS:
 *
 *     "expo-notifications: Android Push notifications (remote notifications)
 *      functionality provided by expo-notifications was removed from Expo Go
 *      with the release of SDK 53. Use a development build instead of Expo Go."
 *
 *   So merely IMPORTING `expo-notifications` at startup crashes Expo Go
 *   before the first frame — before any gate inside a function can run.
 *   That is why guarding the call sites alone was not enough: the crash
 *   happens during evaluation of the import itself.
 *
 *   A function-scoped `require` is only EVALUATED when this function first
 *   runs. In Expo Go the gate is closed, so every call site returns before
 *   reaching this line and the module — with its push-token auto-registration
 *   side effect — is never evaluated at all. In a Development Build the gate
 *   is open and the module loads exactly as it used to.
 *
 * NO file in the app may statically import `expo-notifications` again. The
 * regression test `notificationsRuntime.expoGo.test.ts` fails with the exact
 * user-facing crash if one does.
 */
let notificationsModule: typeof import("expo-notifications") | null = null;

export function loadNotificationsModule(): typeof import("expo-notifications") {
  if (notificationsModule) return notificationsModule;

  if (!areLocalNotificationsActive()) {
    // Defense in depth: a gate-closed runtime must never evaluate the module,
    // whatever call site reaches here in the future.
    throw new Error(
      "expo-notifications must not be loaded in this runtime (Expo Go); " +
        "see docs/TEMP_DISABLED_NOTIFICATIONS.md for the re-enable steps.",
    );
  }

  // Lazy CommonJS require: Metro bundles the module but defers its evaluation
  // to the first call of this function.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  notificationsModule = require("expo-notifications") as typeof import("expo-notifications");
  return notificationsModule;
}
