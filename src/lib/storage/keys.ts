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

  /**
   * Device-scoped first-run flag: the three-screen intro was completed or
   * skipped on this install. Not secret, not account-scoped — deliberately
   * separate from the account-bound onboarding draft.
   */
  INTRO_SEEN: "salamat.intro_seen",

  /**
   * Account-scoped onboarding draft (optional personalization). Holds the
   * in-progress profile fields plus the owning `user_id`, so a draft can
   * never leak across accounts; discarded on load when the owner differs.
   */
  ONBOARDING_DRAFT: "salamat.onboarding_draft",

  /**
   * §24/A — device-scoped recent help-search terms (most-recent first, capped).
   * Not secret, not account-scoped: it is a convenience mirror of what this
   * install typed into the help search, never a profile fact.
   */
  RECENT_SEARCHES: "salamat.recent_searches",

  /**
   * User-created custom measurement definitions saved locally on this device.
   */
  CUSTOM_MEASUREMENTS: "salamat.custom_measurements.v1",

  /**
   * Non-medication treatment plans (measurements, activities, mood/symptoms)
   * created and saved locally on this device.
   */
  TREATMENT_PLANS: "salamat.treatment_plans.v1",

  /**
   * Account-scoped Smart Care Services Intake Wizard draft.
   * Persists in-progress selections across app restarts and enables resuming.
   */
  CARE_SERVICES_DRAFT: "salamat.care_services_draft.v1",

  /**
   * People created locally on this device («فرد تحت مراقبت» wizard drafts:
   * nickname + avatar choice only). Device-only by design — like custom
   * measurements, these are never uploaded to the server (FEAT-002 R-03).
   */
  LOCAL_CARE_RECIPIENTS: "salamat.local_care_recipients.v1",
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];
