/**
 * Wallet domain types (patient-facing financial wallet).
 *
 * The ledger and entitlement response shapes are owned by the API contract;
 * this module adds only patient-facing view-model types.
 */

import type { WalletLedgerEntry } from "@/src/lib/api/endpoints/consultationCommerce";

export type {
  Entitlements,
  WalletLedgerEntry,
  WalletTransactionPage,
} from "@/src/lib/api/endpoints/consultationCommerce";

/** High-level, user-facing grouping of `reason` codes. */
export type WalletTransactionCategory =
  | "topup"
  | "booking"
  | "service"
  | "refund"
  | "gift"
  | "discount"
  | "adjustment"
  | "hold"
  | "other";

/** Filter tabs on the history screen (spec §5). */
export type WalletTxFilter =
  | "all"
  | "deposits"
  | "withdrawals"
  | "refunds"
  | "gift"
  | "failed"
  | "pending";

/** Top-up result states surfaced to the user (spec §3 / page 03). */
export type WalletTopUpResult = "success" | "failed" | "pending" | "unknown";

export interface WalletTopUpConfig {
  /** Inclusive minimum in IRR. */
  minMinor: number;
  /** Inclusive maximum in IRR. */
  maxMinor: number;
  /** Preset suggestions in IRR; labels are derived, never hardcoded. */
  presets: readonly number[];
}

export interface WalletTopUpParams {
  /** Pre-filled amount in IRR when opened from a checkout shortfall. */
  suggestTopUpMinor?: number;
  /** Human-readable context, e.g. "پرداخت نوبت ویزیت حضوری مطب". */
  suggestContext?: string;
}

export interface WalletTransactionDetailParams {
  entryId: string;
}

/** A selected ledger row is display-only; it is never edited in the app. */
export type SelectedWalletTransaction = WalletLedgerEntry;
