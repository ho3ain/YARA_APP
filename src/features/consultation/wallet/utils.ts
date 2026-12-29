/** Pure wallet display/validation helpers. No network or optimistic writes. */

import { toLatinDigits } from "@/src/utils/digits";
import { CONSULTATION_COPY } from "../copy";
import type {
  WalletLedgerEntry,
  WalletTopUpConfig,
  WalletTopUpResult,
  WalletTransactionPage,
} from "./types";

export type WalletTopUpAmountError =
  | "required"
  | "invalid"
  | "below_min"
  | "above_max";

export interface WalletTopUpAmountValidation {
  amountMinor: number | null;
  error: WalletTopUpAmountError | null;
}

/**
 * Parse a patient-entered IRR amount. Persian/Arabic digits and thousands
 * separators are accepted for convenience; the wire value is always a Latin
 * safe integer in IRR.
 */
export function parseWalletTopUpAmount(value: string): number | null {
  const latin = toLatinDigits(value).replace(/[\s,٬]/g, "");
  if (!/^\d+$/.test(latin)) return null;
  const parsed = Number(latin);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/** Validate both the custom amount and a selected preset against the config. */
export function validateWalletTopUpAmount(
  value: string,
  config: WalletTopUpConfig,
): WalletTopUpAmountValidation {
  if (!value.trim()) return { amountMinor: null, error: "required" };
  const amountMinor = parseWalletTopUpAmount(value);
  if (amountMinor === null || amountMinor <= 0) {
    return { amountMinor: null, error: "invalid" };
  }
  if (amountMinor < config.minMinor) {
    return { amountMinor, error: "below_min" };
  }
  if (amountMinor > config.maxMinor) {
    return { amountMinor, error: "above_max" };
  }
  return { amountMinor, error: null };
}

export function walletTopUpAmountErrorCopy(
  error: WalletTopUpAmountError | null,
): string | null {
  switch (error) {
    case "required":
      return CONSULTATION_COPY.walletTopUpAmountRequired;
    case "invalid":
      return CONSULTATION_COPY.walletTopUpAmountInvalid;
    case "below_min":
      return CONSULTATION_COPY.walletTopUpBelowMin;
    case "above_max":
      return CONSULTATION_COPY.walletTopUpAboveMax;
    default:
      return null;
  }
}

function normalizeWalletLedgerEntry(
  value: unknown,
): WalletLedgerEntry | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as Record<string, unknown>;
  const rawAmount = entry.amount_minor;
  const amountMinor =
    typeof rawAmount === "number"
      ? rawAmount
      : typeof rawAmount === "string" && /^\d+$/.test(rawAmount)
        ? Number(rawAmount)
        : null;
  if (
    typeof entry.entry_id !== "string" ||
    entry.entry_id.length === 0 ||
    typeof entry.balance_type !== "string" ||
    (entry.direction !== "credit" && entry.direction !== "debit") ||
    amountMinor === null ||
    !Number.isSafeInteger(amountMinor) ||
    amountMinor <= 0 ||
    typeof entry.reason !== "string" ||
    typeof entry.created_at !== "string"
  ) {
    return null;
  }
  // Postgres bigint values can arrive as strings; normalize only that wire
  // representation, never the financial value itself.
  return { ...entry, amount_minor: amountMinor } as unknown as WalletLedgerEntry;
}

/**
 * Accept only the actual ledger page shape. In particular, an entitlements
 * object returned by a mocked/proxied `/wallet*` route is not silently turned
 * into an empty or fabricated transaction list.
 */
export function parseWalletTransactionPage(
  value: unknown,
): WalletTransactionPage | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as { items?: unknown; total?: unknown };
  if (!Array.isArray(candidate.items)) return null;
  const items = candidate.items.map(normalizeWalletLedgerEntry);
  if (items.some((item) => item === null)) return null;
  const normalizedItems = items.filter(
    (item): item is WalletLedgerEntry => item !== null,
  );
  const rawTotal = candidate.total;
  const parsedTotal =
    typeof rawTotal === "number" && Number.isFinite(rawTotal)
      ? rawTotal
      : typeof rawTotal === "string" && /^\d+$/.test(rawTotal)
        ? Number(rawTotal)
        : normalizedItems.length;
  return {
    items: normalizedItems,
    total:
      Number.isSafeInteger(parsedTotal) && parsedTotal >= 0
        ? parsedTotal
        : normalizedItems.length,
  };
}

/** Human title for a server reason; unknown codes never become fake events. */
export function walletTransactionTitle(reason: string): string {
  const normalized = reason.toLowerCase();
  if (normalized.includes("top_up") || normalized.includes("topup")) {
    return CONSULTATION_COPY.walletTransactionTopUp;
  }
  if (normalized.includes("refund")) {
    return CONSULTATION_COPY.walletTransactionRefund;
  }
  if (normalized.includes("gift") || normalized.includes("compensatory")) {
    return CONSULTATION_COPY.walletTransactionGift;
  }
  if (normalized.includes("booking") || normalized.includes("appointment")) {
    return CONSULTATION_COPY.walletTransactionBooking;
  }
  if (normalized.includes("subscription") || normalized.includes("pro_")) {
    return CONSULTATION_COPY.walletTransactionSubscription;
  }
  if (normalized.includes("service")) {
    return CONSULTATION_COPY.walletTransactionService;
  }
  return CONSULTATION_COPY.walletTransactionOther;
}

/**
 * Only the backend's explicit `verified` response is a success. Other statuses
 * remain visible as pending/unknown; the client never upgrades them locally.
 */
export function walletTopUpResultFromResponse(
  data: { status?: unknown } | null | undefined,
): WalletTopUpResult {
  const status = typeof data?.status === "string" ? data.status : "";
  if (status === "verified") return "success";
  if (["pending", "processing", "initiated", "awaiting_callback"].includes(status)) {
    return "pending";
  }
  if (["failed", "rejected", "cancelled"].includes(status)) return "failed";
  return "unknown";
}
