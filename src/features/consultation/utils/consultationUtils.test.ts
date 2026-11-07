/**
 * Pure-unit evidence for the consultation module's fail-closed rules,
 * currency formatting and error classification. No renderer, no network.
 */

import type { Entitlements, ProPlan } from "../types";
import {
  approvedEmergencyText,
  buildPaymentMethodOptions,
  caseStatusLabel,
  hasOpenDecision,
  isMessageWritable,
  isPlanSellable,
  isTerminalCaseStatus,
  isTopUpAvailable,
  validateDraft,
  canQueueConsultationDraft,
} from "./guards";
import {
  formatCount,
  formatMinorAsRial,
  formatMinorAsToman,
  planDisplayName,
} from "./format";
import {
  describeConsultationError,
  isDeterministicConsultationError,
} from "./consultationErrors";
import { CONSULTATION_COPY } from "../copy";

const entitlements = (overrides: Partial<Entitlements> = {}): Entitlements => ({
  cash_minor: 0,
  compensatory_minor: 0,
  free_trial: 2,
  pro_quota: 0,
  currency: "IRR",
  trial_wiped_by_pro: false,
  emergency: {
    warning_required: true,
    notice_text_fa: null,
    legal_approval_pending: true,
    automatic_detection: false,
    immediate_response_promise: false,
  },
  allowed_file_mime_types: ["image/jpeg", "image/png", "application/pdf"],
  open_decisions: ["psp_provider", "callback_signature", "pro_plan_prices"],
  ...overrides,
});

const plan = (overrides: Partial<ProPlan> = {}): ProPlan => ({
  plan_id: "p-1",
  key: "pro-8",
  quota_per_period: 8,
  price_minor: null,
  duration_days: null,
  currency: "IRR",
  active: true,
  version: 1,
  approval_status: "awaiting_product_approval",
  ...overrides,
});

describe("case lifecycle guards", () => {
  it("recognises the backend's three terminal statuses", () => {
    expect(isTerminalCaseStatus("completed")).toBe(true);
    expect(isTerminalCaseStatus("cancelled")).toBe(true);
    expect(isTerminalCaseStatus("refunded")).toBe(true);
    expect(isTerminalCaseStatus("draft")).toBe(false);
    expect(isTerminalCaseStatus(null)).toBe(false);
  });

  it("only allows messages in the backend's writable statuses", () => {
    expect(isMessageWritable("in_consultation")).toBe(true);
    expect(isMessageWritable("draft")).toBe(false);
    expect(isMessageWritable("completed")).toBe(false);
  });

  it("labels unknown statuses with the raw server value, never a guess", () => {
    expect(caseStatusLabel("completed")).toBe("پایان یافته");
    expect(caseStatusLabel("mystery")).toBe("mystery");
    expect(caseStatusLabel(null)).toBe(CONSULTATION_COPY.undecidedValue);
  });
});

describe("plan sellability — no invented price or duration", () => {
  it("an owner-undecided plan is NOT sellable", () => {
    expect(isPlanSellable(plan())).toBe(false);
    expect(isPlanSellable(plan({ price_minor: 1000 }))).toBe(false);
    expect(isPlanSellable(plan({ duration_days: 30 }))).toBe(false);
    expect(isPlanSellable(plan({ active: false, price_minor: 1000, duration_days: 30 }))).toBe(false);
  });

  it("only a fully decided, active plan is sellable", () => {
    expect(isPlanSellable(plan({ price_minor: 1000, duration_days: 30 }))).toBe(true);
  });
});

describe("payment-method availability — explicit choice, real balances", () => {
  it("free trial and Pro quota are COUNTS, cash/compensatory need the server price", () => {
    const opts = buildPaymentMethodOptions(entitlements(), 500000);
    const byMethod = Object.fromEntries(opts.map((o) => [o.method, o]));
    expect(byMethod.free_trial.available).toBe(true);
    expect(byMethod.pro_quota.available).toBe(false);
    expect(byMethod.cash.available).toBe(false);
    expect(byMethod.compensatory.available).toBe(false);
    expect(byMethod.cash.unavailableReason).toBe(CONSULTATION_COPY.paymentCashUnavailable);
  });

  it("cash is available only when the IRR balance covers the IRR price", () => {
    const opts = buildPaymentMethodOptions(entitlements({ cash_minor: 500000 }), 500000);
    expect(opts.find((o) => o.method === "cash")?.available).toBe(true);
    const short = buildPaymentMethodOptions(entitlements({ cash_minor: 499999 }), 500000);
    expect(short.find((o) => o.method === "cash")?.available).toBe(false);
  });

  it("an unknown price disables both wallet methods", () => {
    const opts = buildPaymentMethodOptions(entitlements({ cash_minor: 9999999 }), null);
    expect(opts.find((o) => o.method === "cash")?.available).toBe(false);
    expect(opts.find((o) => o.method === "compensatory")?.available).toBe(false);
  });

  it("top-up stays blocked while PSP/callback are open decisions", () => {
    expect(isTopUpAvailable(entitlements())).toBe(false);
    expect(isTopUpAvailable(entitlements({ open_decisions: [] }))).toBe(true);
  });

  it("hasOpenDecision reads only the server's list", () => {
    expect(hasOpenDecision(entitlements(), "psp_provider")).toBe(true);
    expect(hasOpenDecision(entitlements(), "nothing")).toBe(false);
    expect(hasOpenDecision(undefined, "psp_provider")).toBe(false);
  });
});

describe("draft validation", () => {
  const draft = (overrides: Record<string, unknown> = {}) => ({
    question: "آیا این دارو با دیابت تداخل دارد؟",
    topicId: null,
    intentId: null,
    priority: "standard" as const,
    method: "free_trial" as const,
    answers: {},
    ...overrides,
  });

  it("requires an online session, a question and an explicit method", () => {
    expect(validateDraft(draft(), true).ok).toBe(true);
    expect(validateDraft(draft(), false).reason).toBe(CONSULTATION_COPY.errorOffline);
    expect(validateDraft(draft({ question: "  " }), true).reason).toBe(
      CONSULTATION_COPY.questionRequired,
    );
    expect(validateDraft(draft({ question: "x".repeat(8001) }), true).reason).toBe(
      CONSULTATION_COPY.questionTooLong,
    );
    expect(validateDraft(draft({ method: null }), true).reason).toBe(
      CONSULTATION_COPY.paymentExplicit,
    );
  });
});

describe("offline queue eligibility (§17)", () => {
  it("allows QUEUING a valid draft offline but never claims a submission", () => {
    const draft = {
      question: "سوال من",
      topicId: null,
      intentId: null,
      priority: "standard" as const,
      method: "free_trial" as const,
      answers: {},
    };
    expect(canQueueConsultationDraft(draft)).toBe(true);
    expect(validateDraft(draft, false).ok).toBe(false);
    expect(canQueueConsultationDraft({ ...draft, method: null })).toBe(false);
    expect(canQueueConsultationDraft({ ...draft, question: "" })).toBe(false);
    expect(canQueueConsultationDraft({ ...draft, question: "x".repeat(8001) })).toBe(false);
  });
});

describe("legal notice — never invented", () => {
  it("returns null while approval is pending, even if a string is present", () => {
    expect(
      approvedEmergencyText({
        notice_text_fa: "متن تستی",
        legal_approval_pending: true,
      }),
    ).toBeNull();
  });

  it("returns only an approved, non-empty, server-owned text", () => {
    expect(
      approvedEmergencyText({
        notice_text_fa: "متن تأیید شده سرور",
        legal_approval_pending: false,
      }),
    ).toBe("متن تأیید شده سرور");
    expect(
      approvedEmergencyText({ notice_text_fa: null, legal_approval_pending: false }),
    ).toBeNull();
  });
});

describe("IRR display formatting", () => {
  it("1 toman = 10 IRR; counts are never formatted as money", () => {
    expect(formatMinorAsToman(500000)).toContain("تومان");
    expect(formatMinorAsRial(500000)).toContain("ریال");
    expect(formatCount(2)).toBe("۲");
    expect(formatMinorAsToman(null)).toBe(CONSULTATION_COPY.undecidedValue);
  });

  it("never invents a plan brand name", () => {
    expect(planDisplayName("pro-8")).toBe("pro-8");
    expect(planDisplayName(null)).toBe(CONSULTATION_COPY.undecidedValue);
  });
});

describe("error classification — status + message + details", () => {
  it("maps domain messages carried in `message`, not in a fabricated `code`", () => {
    expect(
      describeConsultationError({ status: 503, message: "VIEWER_TTL_NOT_CONFIGURED" }),
    ).toBe(CONSULTATION_COPY.fileViewerTtlMissing);
    expect(
      describeConsultationError({ status: 409, message: "ORDER_ALREADY_EXISTS_FOR_CASE" }),
    ).toBe("برای این پرونده پیشتر سفارش ثبت شده است.");
  });

  it("never leaks the raw technical string into the UI", () => {
    const text = describeConsultationError({
      status: 503,
      message: "CALLBACK_VERIFICATION_FAILED: bad-signature",
    });
    expect(text).toBe(CONSULTATION_COPY.paymentGatewayUnavailable);
    expect(text).not.toContain("CALLBACK_VERIFICATION_FAILED");
  });

  it("distinguishes permission, missing, 501 and conflict verdicts", () => {
    expect(describeConsultationError({ status: 403, code: "FORBIDDEN" })).toBe(
      CONSULTATION_COPY.errorPermission,
    );
    expect(describeConsultationError({ status: 404, code: "NOT_FOUND" })).toBe(
      CONSULTATION_COPY.errorNotFound,
    );
    expect(describeConsultationError({ status: 501 })).toBe(CONSULTATION_COPY.errorUnavailable);
  });

  it("marks deterministic 4xx as non-retryable", () => {
    expect(isDeterministicConsultationError({ status: 409 })).toBe(true);
    expect(isDeterministicConsultationError({ status: 429 })).toBe(false);
    expect(isDeterministicConsultationError({ status: 503 })).toBe(false);
  });
});
