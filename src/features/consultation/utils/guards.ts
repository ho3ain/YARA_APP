/**
 * Pure decision helpers for the consultation UI.
 *
 * Every rule here is derived from the frozen backend contract, never from a
 * product guess. Keeping them pure makes the fail-closed behaviour testable
 * without a navigator, a network client or a renderer.
 */

import type { ConsultationDraft, Entitlements, PaymentMethodOption, ProPlan } from "../types";
import {
  CASE_PRIORITY_LABELS,
  CASE_STATUS_LABELS,
  MESSAGE_WRITABLE_STATUSES,
  MIME_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  SCAN_STATE_LABELS,
  TERMINAL_CASE_STATUSES,
} from "../constants";
import { CONSULTATION_COPY } from "../copy";

export function isTerminalCaseStatus(status: string | null | undefined): boolean {
  return typeof status === "string" && TERMINAL_CASE_STATUSES.includes(status);
}

export function isMessageWritable(status: string | null | undefined): boolean {
  return typeof status === "string" && MESSAGE_WRITABLE_STATUSES.includes(status);
}

/** A plan is sellable only when BOTH open values have been decided. */
export function isPlanSellable(plan: ProPlan | null | undefined): boolean {
  if (!plan) return false;
  return (
    plan.active === true &&
    typeof plan.price_minor === "number" &&
    plan.price_minor > 0 &&
    typeof plan.duration_days === "number" &&
    plan.duration_days > 0
  );
}

export function caseStatusLabel(status: string | null | undefined): string {
  if (!status) return CONSULTATION_COPY.undecidedValue;
  return CASE_STATUS_LABELS[status] ?? status;
}

export function casePriorityLabel(priority: string | null | undefined): string {
  if (!priority) return CASE_PRIORITY_LABELS.standard;
  return CASE_PRIORITY_LABELS[priority] ?? priority;
}

export function mimeLabel(mime: string): string {
  return MIME_LABELS[mime] ?? mime;
}

export function scanStateLabel(state: string | null | undefined): string {
  if (!state) return CONSULTATION_COPY.undecidedValue;
  return SCAN_STATE_LABELS[state] ?? state;
}

export function hasOpenDecision(
  entitlements: Entitlements | null | undefined,
  key: string,
): boolean {
  return entitlements?.open_decisions?.includes(key) ?? false;
}

/** Never invent legal wording: only a non-empty, server-owned text is shown. */
export function approvedEmergencyText(
  notice: { notice_text_fa: string | null; legal_approval_pending: boolean } | null | undefined,
): string | null {
  if (!notice) return null;
  const text = notice.notice_text_fa?.trim();
  if (!text || notice.legal_approval_pending) return null;
  return text;
}

/** Top-up is disabled until a real PSP and a signed callback are decided. */
export function isTopUpAvailable(
  entitlements: Entitlements | null | undefined,
): boolean {
  if (!entitlements) return false;
  return (
    !hasOpenDecision(entitlements, "psp_provider") &&
    !hasOpenDecision(entitlements, "callback_signature")
  );
}

/**
 * Build the four payment-method options from REAL entitlements and the
 * server-owned price. No method is enabled on a guess.
 */
export function buildPaymentMethodOptions(
  entitlements: Entitlements | null | undefined,
  priceMinor: number | null,
): PaymentMethodOption[] {
  const priceKnown = typeof priceMinor === "number" && priceMinor > 0;
  const balances = entitlements
    ? {
        free_trial: entitlements.free_trial,
        pro_quota: entitlements.pro_quota,
        cash_minor: entitlements.cash_minor,
        compensatory_minor: entitlements.compensatory_minor,
      }
    : null;

  const descriptions: Record<string, string> = {
    free_trial: "دو فرصت مادامالعمر، غیرپولی و بدون انقضا",
    pro_quota: "یک واحد از سهمیهٔ دورهٔ فعال مصرف میشود",
    cash: "از موجودی نقدی کیف پول کسر میشود",
    compensatory: "از اعتبار جبرانی کیف پول کسر میشود",
  };

  return PAYMENT_METHODS.map((method): PaymentMethodOption => {
    const label = PAYMENT_METHOD_LABELS[method] ?? method;
    let available = false;
    let unavailableReason: string | null = null;

    if (!balances) {
      unavailableReason = CONSULTATION_COPY.gatewayUnavailable;
    } else {
      switch (method) {
        case "free_trial":
          available = balances.free_trial > 0;
          unavailableReason = available ? null : CONSULTATION_COPY.paymentTrialUnavailable;
          break;
        case "pro_quota":
          available = balances.pro_quota > 0;
          unavailableReason = available ? null : CONSULTATION_COPY.paymentQuotaUnavailable;
          break;
        case "cash":
          available = priceKnown && balances.cash_minor >= (priceMinor as number);
          unavailableReason = available
            ? null
            : priceKnown
              ? CONSULTATION_COPY.paymentCashUnavailable
              : CONSULTATION_COPY.priceNotAvailable;
          break;
        case "compensatory":
          available =
            priceKnown && balances.compensatory_minor >= (priceMinor as number);
          unavailableReason = available
            ? null
            : priceKnown
              ? CONSULTATION_COPY.paymentCompensatoryUnavailable
              : CONSULTATION_COPY.priceNotAvailable;
          break;
      }
    }

    return { method, label, description: descriptions[method], available, unavailableReason };
  });
}

/** Draft validation — explicit method choice and a bounded question are mandatory. */
export function validateDraft(
  draft: ConsultationDraft,
  isOnline: boolean,
): { ok: boolean; reason: string | null } {
  if (!isOnline) return { ok: false, reason: CONSULTATION_COPY.errorOffline };
  const question = draft.question.trim();
  if (question.length === 0) return { ok: false, reason: CONSULTATION_COPY.questionRequired };
  if (question.length > 8000) return { ok: false, reason: CONSULTATION_COPY.questionTooLong };
  if (!draft.method) return { ok: false, reason: CONSULTATION_COPY.paymentExplicit };
  return { ok: true, reason: null };
}


/**
 * A consultation draft may be QUEUED offline (but not submitted) when the
 * question and the explicit payment method are both valid. Financial/medical
 * writes are never executed offline: replay re-authorizes every call on the
 * server with a fresh, owner-bound idempotency key (§17 of the owner spec).
 */
export function canQueueConsultationDraft(draft: ConsultationDraft): boolean {
  const question = draft.question.trim();
  return (
    question.length > 0 &&
    question.length <= 8000 &&
    draft.method !== null
  );
}
