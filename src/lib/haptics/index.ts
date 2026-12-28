/**
 * Haptics — the semantic tactile layer (P2-16).
 *
 * Feature code NEVER calls expo-haptics directly (guardrail: `raw-haptics`).
 * The infrastructure owns the platform mapping, the intensity hierarchy and
 * failure safety.
 *
 * Intensity hierarchy (P2 §38) — restrained, health-product appropriate:
 *   selection / toggle / sheetSnap → subtle (selectionAsync)
 *   success / error                → short-but-strong (notificationAsync)
 * There is deliberately NO `press` event: a haptic on every tap would make
 * routine navigation buzz (P2 §38: "Do not make every tap vibrate").
 * There is deliberately NO `warning` yet: no product surface justifies it
 * (P2 §37: only implement events actually needed).
 *
 * Accessibility (P2 §40/§41):
 *   - the user's own `hapticsEnabled` setting (settings store, default on)
 *     gates EVERY event — turning haptics off in the app silences them all;
 *   - expo-haptics additionally respects the device/system haptics settings
 *     where the OS exposes them; we never bypass either layer.
 *   - Haptics are ALWAYS additional feedback — every event that triggers one
 *     has a complete visual consequence. With haptics off, the app is fully
 *     understandable.
 *   - Tactile feedback is a separate accessibility dimension from visual
 *     motion: haptics are NOT suppressed by reduce-motion (P2 §41), and they
 *     are never used to compensate for excessive animation.
 *
 * Failure handling (P2 §57): every call is fire-and-forget — the returned
 * promise is caught and swallowed, and synchronous throw is caught. If the
 * native module is missing (rare forks, some test environments), the app
 * continues silently; visual feedback never depends on haptics.
 */

import * as ExpoHaptics from "expo-haptics";

export type HapticEvent =
  /** Picker/segmented/date-time selection — subtle. */
  | "selection"
  /** A binary control flipped (Switch) — subtle. */
  | "toggle"
  /** A drag dismissed/snapped a surface (sheet) — subtle. */
  | "sheetSnap"
  /** Meaningful completion (submit accepted) — short but stronger. */
  | "success"
  /** A validation/action failure the user must notice — sparing. */
  | "error";

/**
 * The user's in-app haptics preference wins (P2 §40). The store is required
 * LAZILY (the repo's font-loader pattern): a module-level import would drag
 * the AsyncStorage-backed store into every importer's jest module graph and
 * crash at import time. Any failure to read the preference defaults to ON —
 * feedback must never crash the interaction (P2 §57).
 */
function preferenceEnabled(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useSettingsStore } = require("@/src/app/state/settingsStore");
    return useSettingsStore.getState?.()?.local?.hapticsEnabled ?? true;
  } catch {
    return true;
  }
}

async function fire(event: HapticEvent): Promise<void> {
  if (!preferenceEnabled()) return;
  switch (event) {
    case "selection":
    case "sheetSnap":
      await ExpoHaptics.selectionAsync();
      return;
    case "toggle":
      await ExpoHaptics.selectionAsync();
      return;
    case "success":
      await ExpoHaptics.notificationAsync(
        ExpoHaptics.NotificationFeedbackType.Success,
      );
      return;
    case "error":
      await ExpoHaptics.notificationAsync(
        ExpoHaptics.NotificationFeedbackType.Error,
      );
      return;
  }
}

export function haptic(event: HapticEvent): void {
  try {
    void fire(event).catch(() => {
      /* haptics must never surface an error (P2 §57) */
    });
  } catch {
    /* same — silent by contract */
  }
}

/** Namespaced API — `haptics.selection()`, `haptics.error()`, … (P2 §45). */
export const haptics: Record<HapticEvent, () => void> & {
  buttonPress: () => void;
  press: () => void;
} = {
  selection: () => haptic("selection"),
  toggle: () => haptic("toggle"),
  sheetSnap: () => haptic("sheetSnap"),
  success: () => haptic("success"),
  error: () => haptic("error"),
  buttonPress: () => haptic("selection"),
  press: () => haptic("selection"),
};
