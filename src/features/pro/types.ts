import type { ChipVariant } from "@/src/components/ui/Chip";

/**
 * Yara Pro — the entitlement contract the account page renders against.
 *
 * The backend NOW exposes real commerce endpoints (`/consultation-commerce/
 * entitlements`, `/subscriptions/plans`). `useProEntitlementSync` writes the
 * server-derived state into `useProStore`; this module is only the render
 * contract. `not_configured` remains as the pre-hydration/test default.
 * No plan name, price, expiry or renewal date is ever invented: the backend
 * has no GET for the current subscription record.
 */
export type ProStatus =
  /** Pre-hydration default: nothing has been read from the server yet. */
  | "not_configured"
  /** Server responded, but this account has no active Pro quota. */
  | "not_entitled"
  | "active"
  /** Paid, but the provider has not confirmed it yet. */
  | "pending"
  /** Paid period ended; access is still tolerated for a short while. */
  | "grace"
  | "expired"
  | "cancelled";

export type ProEntitlement = {
  status: ProStatus;
  /** Human plan name as the billing system spells it (`null` = unknown). */
  plan: string | null;
  /** `YYYY-MM-DD` (or ISO instant) the paid period ends, from the provider. */
  current_period_end: string | null;
  /** `YYYY-MM-DD` (or ISO instant) the provider will charge again. */
  renews_at: string | null;
};

export type ProCardRow = {
  label: string;
  value: string;
};

/** Everything the Profile card (and the landing page) needs, already in words. */
export type ProCardViewModel = {
  title: string;
  /** One-line state sentence: «اشتراک Pro فعال است», … */
  headline: string;
  /** Supporting line; `null` renders nothing. */
  detail: string | null;
  badge: { label: string; variant: ChipVariant } | null;
  /** Real fields only (plan / end of period / renewal) — never placeholders. */
  rows: ProCardRow[];
  /**
   * The value axes Pro is designed on. Non-empty only in the pitch states
   * (`not_configured`), where there is no status to report — an account with a
   * real entitlement sees its own data instead of marketing.
   */
  benefits: string[];
  /** Line introducing `benefits`; `null` renders nothing. */
  benefitsLead: string | null;
  /**
   * `null` means the card must not push the user into a purchase, which is the
   * whole point of the active state.
   */
  ctaLabel: string | null;
};

export const PRO_CARD_TITLE = "اشتراک ویژه";
