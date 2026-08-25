/**
 * Storage key constants.
 *
 * NEVER store access_token in SecureStore or AsyncStorage — it lives in memory only.
 * See: api context/phase-4e/FRONTEND-HANDOFF.md §3.1
 */

export const STORAGE_KEYS = {
  /** Refresh token (long-lived). MUST be in SecureStore. */
  REFRESH_TOKEN: "salamat.refresh_token",
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];
