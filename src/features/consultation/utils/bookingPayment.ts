import type { BookingDto } from "@/src/lib/api/endpoints";

export interface WalletPaymentResult {
  status: string;
  booking_status?: string;
  confirmation_status?: string;
  payment_reference?: string;
}

export interface BookingPaymentDetails {
  intents: Record<string, unknown>[];
  refunds?: Record<string, unknown>[];
}

export type WalletPaymentResolution =
  | {
      kind: "confirmed";
      booking: BookingDto;
      paymentReference: string;
    }
  | {
      kind: "reconciliation_required";
      booking: BookingDto | null;
      reason: string;
    }
  | {
      kind: "failed";
      booking: BookingDto | null;
      reason: string;
    };

export function isConfirmedBookingStatus(status: unknown): boolean {
  // RESCHEDULED is still an active, already-paid appointment. It must not
  // trigger a second checkout or be shown as a failed payment after capture.
  return ["CONFIRMED", "RESCHEDULED", "IN_PROGRESS", "COMPLETED"].includes(
    String(status),
  );
}

type FinancialRecord = Record<string, unknown>;

/**
 * Keep only financial evidence attributable to the booking's payer. The same
 * fail-closed legacy-payer rules are shared by recovery and screen presentation.
 */
export function filterBookingPaymentDetails(
  details: {
    intents?: FinancialRecord[] | null;
    refunds?: FinancialRecord[] | null;
  } | null | undefined,
  booking?: {
    payer_user_id?: string | null;
    patient_user_id?: string | null;
    created_by_user_id?: string | null;
  } | null,
): BookingPaymentDetails {
  return scopeBookingPaymentDetails(details, booking);
}

function financialNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function financialTime(value: unknown): number | null {
  if (typeof value !== "string" && !(value instanceof Date)) return null;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

function firstFinancialTime(values: unknown[]): number | null {
  for (const value of values) {
    const parsed = financialTime(value);
    if (parsed !== null) return parsed;
  }
  return null;
}

function intentEventTime(intent: FinancialRecord, refunded = false): number | null {
  return firstFinancialTime(
    refunded
      ? [intent.updated_at, intent.created_at, intent.verified_at]
      : [intent.verified_at, intent.updated_at, intent.created_at],
  );
}

function refundRowEventTime(refund: FinancialRecord): number | null {
  return firstFinancialTime([
    refund.completed_at,
    refund.updated_at,
    refund.requested_at,
    refund.created_at,
  ]);
}

function sameIntent(left: FinancialRecord, right: FinancialRecord): boolean {
  return left.intent_id !== null && left.intent_id !== undefined &&
    right.intent_id !== null && right.intent_id !== undefined &&
    String(left.intent_id) === String(right.intent_id);
}

function samePayer(left: FinancialRecord, right: FinancialRecord): boolean {
  const leftId = typeof left.patient_user_id === "string" && left.patient_user_id
    ? left.patient_user_id
    : null;
  const rightId = typeof right.patient_user_id === "string" && right.patient_user_id
    ? right.patient_user_id
    : null;
  // Preserve compatibility with legacy rows that omitted payer IDs, but never
  // let two known, different payers supersede one another.
  return !leftId || !rightId || leftId === rightId;
}

function completedRefundRows(
  refunds: FinancialRecord[],
  intent: FinancialRecord,
): FinancialRecord[] {
  return refunds.filter(
    (refund) =>
      sameIntent(intent, refund) &&
      ["SUCCEEDED", "PARTIAL"].includes(String(refund.status).toUpperCase()),
  );
}

function refundedAmountForIntent(
  intent: FinancialRecord,
  refunds: FinancialRecord[],
): number {
  const ledgerTotal = completedRefundRows(refunds, intent).reduce(
    (total, refund) => total + Math.max(0, financialNumber(refund.amount_minor) ?? 0),
    0,
  );
  return Math.max(financialNumber(intent.refunded_minor) ?? 0, ledgerTotal);
}

function isFullyRefundedIntent(
  intent: FinancialRecord,
  refunds: FinancialRecord[],
): boolean {
  if (String(intent.status).toUpperCase() === "REFUNDED") return true;
  const amount = financialNumber(intent.amount_minor);
  if (amount !== null && refundedAmountForIntent(intent, refunds) >= amount) {
    return true;
  }
  return completedRefundRows(refunds, intent).some(
    (refund) => String(refund.status).toUpperCase() === "SUCCEEDED",
  );
}

function recordPayerId(row: FinancialRecord): string | null {
  const value =
    (typeof row.patient_user_id === "string" && row.patient_user_id) ||
    (typeof row.payer_user_id === "string" && row.payer_user_id) ||
    null;
  return value ? String(value) : null;
}

function scopeBookingPaymentDetails(
  details: {
    intents?: FinancialRecord[] | null;
    refunds?: FinancialRecord[] | null;
  } | null | undefined,
  booking?: {
    payer_user_id?: string | null;
    patient_user_id?: string | null;
    created_by_user_id?: string | null;
  } | null,
): BookingPaymentDetails {
  const allIntents = details?.intents ?? [];
  const allRefunds = details?.refunds ?? [];
  const recordedPayerId = booking?.payer_user_id || null;
  const knownPayerIds = new Set<string>();
  for (const row of [...allIntents, ...allRefunds]) {
    const payerId = recordPayerId(row);
    if (payerId) knownPayerIds.add(payerId);
  }

  const selectPayer = (payerId: string) => {
    const intents = allIntents.filter(
      (intent) => recordPayerId(intent) === payerId,
    );
    const refunds = allRefunds.filter((refund) => {
      const refundPayerId = recordPayerId(refund);
      if (refundPayerId) return refundPayerId === payerId;
      if (refund.intent_id === null || refund.intent_id === undefined) {
        return false;
      }
      return intents.some((intent) => sameIntent(intent, refund));
    });
    return { intents, refunds };
  };

  // A missing booking payer is not permission to choose any intent in the
  // response. Legacy rows without payer IDs remain recoverable; a single
  // identified legacy payer is recoverable only for the booking's patient or booker.
  // Multiple/unrelated payer identities fail closed instead of risking a
  // receipt or reconciliation for somebody else's wallet payment. A standalone
  // receipt selector has no booking identity and retains legacy presentation.
  const legacyPartyIds = new Set<string>();
  for (const partyId of [booking?.patient_user_id, booking?.created_by_user_id]) {
    if (partyId) legacyPartyIds.add(partyId);
  }
  const onlyKnownPayerId =
    knownPayerIds.size === 1 ? [...knownPayerIds][0] : null;
  const uniqueLegacyPayerId =
    !recordedPayerId &&
    onlyKnownPayerId &&
    legacyPartyIds.has(onlyKnownPayerId)
      ? onlyKnownPayerId
      : null;
  const hasBookingContext = booking !== null && booking !== undefined;
  const scoped =
    recordedPayerId
      ? selectPayer(recordedPayerId)
      : uniqueLegacyPayerId
        ? selectPayer(uniqueLegacyPayerId)
        : !hasBookingContext || knownPayerIds.size === 0
          ? { intents: allIntents, refunds: allRefunds }
          : null;
  return scoped ?? { intents: [], refunds: [] };
}

export function findCapturedPayment(
  details: {
    intents?: FinancialRecord[] | null;
    refunds?: FinancialRecord[] | null;
  } | null | undefined,
  booking?: {
    payer_user_id?: string | null;
    patient_user_id?: string | null;
    created_by_user_id?: string | null;
  } | null,
) {
  const { intents: candidates, refunds = [] } = scopeBookingPaymentDetails(
    details,
    booking,
  );
  const intentsById = new Map<string, FinancialRecord>();
  for (const intent of candidates) {
    if (intent.intent_id !== null && intent.intent_id !== undefined) {
      intentsById.set(String(intent.intent_id), intent);
    }
  }

  type RefundEvent = {
    kind: "intent" | "row";
    index: number;
    intentId?: unknown;
    payer: unknown;
    time: number | null;
    full: boolean;
  };
  const refundEvents: RefundEvent[] = [];
  candidates.forEach((intent, index) => {
    if (!isFullyRefundedIntent(intent, refunds)) return;
    refundEvents.push({
      kind: "intent",
      index,
      intentId: intent.intent_id,
      payer: intent.patient_user_id,
      time: intentEventTime(intent, true),
      full: true,
    });
  });
  refunds.forEach((refund, index) => {
    if (!["SUCCEEDED", "PARTIAL"].includes(String(refund.status).toUpperCase())) {
      return;
    }
    const linkedIntent = refund.intent_id === null || refund.intent_id === undefined
      ? undefined
      : intentsById.get(String(refund.intent_id));
    const payer = typeof refund.patient_user_id === "string" && refund.patient_user_id
      ? refund.patient_user_id
      : typeof refund.payer_user_id === "string" && refund.payer_user_id
        ? refund.payer_user_id
        : linkedIntent?.patient_user_id ?? null;
    refundEvents.push({
      kind: "row",
      index,
      intentId: refund.intent_id,
      payer,
      time: refundRowEventTime(refund) ??
        (linkedIntent ? intentEventTime(linkedIntent, true) : null),
      full: linkedIntent
        ? isFullyRefundedIntent(linkedIntent, refunds)
        : String(refund.status).toUpperCase() === "SUCCEEDED",
    });
  });

  const decorated = candidates.map((intent, index) => ({
    intent,
    index: candidates.indexOf(intent),
    captureTime: intentEventTime(intent),
  }));
  decorated.sort((left, right) => {
    if (
      left.captureTime !== null && right.captureTime !== null &&
      left.captureTime !== right.captureTime
    ) {
      return right.captureTime - left.captureTime;
    }
    return left.index - right.index;
  });

  const match = decorated.find(({ intent, index }) => {
    if (!["CAPTURED", "PARTIALLY_REFUNDED"].includes(String(intent.status).toUpperCase())) {
      return false;
    }
    // A direct completed refund is authoritative even for a legacy row with
    // no timestamp or payer ID.
    if (isFullyRefundedIntent(intent, refunds)) return false;
    const captureTime = intentEventTime(intent);
    return !refundEvents.some((event) => {
      if (!event.full) return false;
      if (
        intent.intent_id !== null && intent.intent_id !== undefined &&
        event.intentId !== null && event.intentId !== undefined &&
        String(intent.intent_id) === String(event.intentId)
      ) {
        return true;
      }
      if (!samePayer(intent, { patient_user_id: event.payer })) return false;
      if (captureTime !== null && event.time !== null) {
        // Refund-first on a timestamp tie prevents resurrecting a capture.
        return event.time >= captureTime;
      }
      // Only intent rows share the API's newest-first ordering. Separate
      // refund arrays cannot provide a safe cross-array order fallback.
      return event.kind === "intent" && event.index <= index;
    });
  });
  return match?.intent ?? null;
}

function capturedIntent(
  details: BookingPaymentDetails | null,
  booking?: BookingDto | null,
) {
  return findCapturedPayment(details, booking);
}

function intentReference(
  intent: Record<string, unknown> | null | undefined,
): string | null {
  return typeof intent?.payment_reference === "string" && intent.payment_reference
    ? intent.payment_reference
    : null;
}

function errorReason(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && code) return code;
  }
  return "PAYMENT_RESULT_UNVERIFIED";
}

/**
 * Resolve one wallet attempt from server responses only. A transport error is
 * not proof of failure: the booking and payment intents are reloaded, and a
 * captured intent is replayed with the SAME idempotency key to finish booking
 * reconciliation. This function never cancels a booking or invents a receipt.
 */
export async function resolveWalletPaymentAttempt(input: {
  idempotencyKey: string;
  pay: (idempotencyKey: string) => Promise<WalletPaymentResult>;
  getBooking: () => Promise<BookingDto>;
  getPayment: () => Promise<BookingPaymentDetails>;
}): Promise<WalletPaymentResolution> {
  let result: WalletPaymentResult | null = null;
  let attemptError: unknown = null;

  try {
    result = await input.pay(input.idempotencyKey);
  } catch (error) {
    attemptError = error;
  }

  if (result) {
    if (result.status === "CAPTURED") {
      const booking = await input.getBooking().catch(() => null);
      if (!booking || !isConfirmedBookingStatus(booking.status)) {
        return {
          kind: "reconciliation_required",
          booking,
          reason: "SERVER_BOOKING_NOT_CONFIRMED",
        };
      }

      let paymentReference = result.payment_reference || null;
      if (!paymentReference) {
        const details = await input.getPayment().catch(() => null);
        paymentReference = intentReference(capturedIntent(details, booking));
      }
      if (!paymentReference) {
        return {
          kind: "reconciliation_required",
          booking,
          reason: "PAYMENT_REFERENCE_UNAVAILABLE",
        };
      }
      return { kind: "confirmed", booking, paymentReference };
    }

    if (["FAILED", "CANCELLED", "EXPIRED"].includes(result.status)) {
      const booking = await input.getBooking().catch(() => null);
      // A later failed attempt must not hide an earlier captured payment that
      // the server has already confirmed. Use the reloaded payment evidence,
      // never the optimistic status of this attempt.
      if (booking && isConfirmedBookingStatus(booking.status)) {
        const details = await input.getPayment().catch(() => null);
        const captured = capturedIntent(details, booking);
        const paymentReference =
          result.payment_reference || intentReference(captured);
        if (captured && paymentReference) {
          return { kind: "confirmed", booking, paymentReference };
        }
      }
      return {
        kind: "failed",
        booking,
        reason: `PAYMENT_${result.status}`,
      };
    }

    const booking = await input.getBooking().catch(() => null);
    return {
      kind: "reconciliation_required",
      booking,
      reason: `PAYMENT_${result.status || "UNKNOWN"}`,
    };
  }

  const [booking, details] = await Promise.all([
    input.getBooking().catch(() => null),
    input.getPayment().catch(() => null),
  ]);
  const captured = capturedIntent(details, booking);

  if (captured && booking && isConfirmedBookingStatus(booking.status)) {
    const paymentReference = intentReference(captured);
    if (paymentReference) {
      return { kind: "confirmed", booking, paymentReference };
    }
    return {
      kind: "reconciliation_required",
      booking,
      reason: "PAYMENT_REFERENCE_UNAVAILABLE",
    };
  }

  if (captured) {
    // The first response was lost or ambiguous. Replaying the same key lets
    // the backend reconcile its captured intent without another wallet debit.
    try {
      const replay = await input.pay(input.idempotencyKey);
      if (replay.status === "CAPTURED") {
        const refreshed = await input.getBooking().catch(() => booking);
        const paymentReference = replay.payment_reference || intentReference(captured);
        if (
          refreshed &&
          isConfirmedBookingStatus(refreshed.status) &&
          paymentReference
        ) {
          return { kind: "confirmed", booking: refreshed, paymentReference };
        }
      } else if (["FAILED", "CANCELLED", "EXPIRED"].includes(replay.status)) {
        return {
          kind: "failed",
          booking,
          reason: `PAYMENT_${replay.status}`,
        };
      }
    } catch {
      // A captured payment remains captured even if reconciliation is still
      // unavailable. Do not convert that uncertainty into a cancellation.
    }
    return {
      kind: "reconciliation_required",
      booking,
      reason: "BOOKING_CONFIRMATION_PENDING",
    };
  }

  if (booking && ["EXPIRED", "CANCELLED"].includes(booking.status)) {
    return {
      kind: "failed",
      booking,
      reason: `BOOKING_${booking.status}`,
    };
  }

  return {
    kind: "failed",
    booking,
    reason: errorReason(attemptError),
  };
}
