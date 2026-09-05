/**
 * Storage key constants.
 *
 * NEVER store access_token in SecureStore or AsyncStorage — it lives in memory only.
 * See: api context/phase-4e/FRONTEND-HANDOFF.md §3.1
 */

export const STORAGE_KEYS = {
  /** Refresh token (long-lived). MUST be in SecureStore. */
  REFRESH_TOKEN: "salamat.refresh_token",

  /**
   * Device-scoped settings (theme mode, accessibility, sound choice). AsyncStorage:
   * none of it is secret, and it must be readable on the very first frame so the
   * app does not flash the wrong theme.
   */
  APP_SETTINGS: "salamat.app_settings",

  /**
   * The app-lock envelope (salt + iterations + derived hash). MUST be in
   * SecureStore, and it is still never the PIN: the plaintext is not recoverable
   * from this value, which is why recovery can only replace it.
   */
  PIN_ENVELOPE: "salamat.app_pin_envelope",

  /** Local lockout mirror (failure count + cooldown), so an offline app obeys it too. */
  PIN_LOCK_STATE: "salamat.app_pin_lock_state",
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];
