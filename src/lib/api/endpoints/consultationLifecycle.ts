/**
 * Consolidated consultation lifecycle — PATIENT slice.
 *
 * Contract source: `YARA_BACKEND/src/modules/consultation-lifecycle/controllers/
 * patient.controller.ts` and `dto/lifecycle.dto.ts`. This is a REAL API surface:
 * no simulated success, no local closure, no invented notification. Values the
 * owner left open remain `null` / fail-closed in the backend.
 */

import { apiClient } from "../client";
import { newIdempotencyKey } from "./support";

const PREFIX = "/consultation-lifecycle/patient";

export type LifecycleRecord = Record<string, unknown>;

export type PendingOrderMethod =
  | "free_trial"
  | "pro_quota"
  | "cash"
  | "compensatory";

export interface CreatePendingOrderBody {
  caseId: string;
  method: PendingOrderMethod;
  /** Doctor consultation is disabled by owner decision; structure only. */
  serviceTypeKey: "pharmacist";
}

export interface CurrentSubscription {
  subscription: {
    subscription_id: string | null;
    plan_key: string | null;
    plan_name_fa: string | null;
    price_minor: number | null;
    duration_days: number | null;
    started_at: string | null;
    ends_at: string | null;
    quota_total: number | null;
    quota_used: number | null;
    quota_remaining: number | null;
    status: string | null;
    renewal_at: string | null;
  } | null;
  pro_quota: number;
}

export interface CreateWalletHoldBody {
  caseId: string;
  method: PendingOrderMethod;
  amountMinor: number;
  reasonCode: string;
}

export const END_REASON_CODES = [
  "ANSWERED",
  "IN_PERSON_VISIT",
  "OUT_OF_SCOPE",
  "REFERRED_SPECIALIST",
  "MORE_EXAMINATION",
  "PATIENT_INACTIVE",
  "OTHER",
] as const;
export type EndReasonCode = (typeof END_REASON_CODES)[number];

export const APPEAL_REASON_CODES = [
  "NO_RESPONSE_IN_TIME",
  "INCOMPLETE_OR_UNCLEAR_ANSWER",
  "IRRELEVANT_ANSWER",
  "INAPPROPRIATE_BEHAVIOR",
  "UNANSWERED_QUESTIONS",
  "SCIENTIFICALLY_INCORRECT",
  "OTHER",
] as const;
export type AppealReasonCode = (typeof APPEAL_REASON_CODES)[number];

export const REPORT_REASON_CODES = [
  "INSULT_OR_DISRESPECT",
  "ADVERTISING_OR_SPAM",
  "IRRELEVANT_OR_HARASSMENT",
  "INAPPROPRIATE_INFORMATION",
  "THREAT_OR_ABUSE",
  "OTHER",
] as const;
export type ReportReasonCode = (typeof REPORT_REASON_CODES)[number];

export interface LifecyclePolicy {
  acceptance_due_minutes: number;
  response_due_minutes: number;
  chat_duration_hours: number;
  chat_warning_minutes: number;
  record_access_hours: number;
  appeal_window_hours: number;
  settlement_calendar_days: number[];
  provider_platform_share: number | null;
  doctor_enabled: boolean;
  doctor_fee_minor: number | null;
  minimum_initial_top_up_minor: number | null;
  initial_gift_credit_minor: number | null;
  time_source: string;
}

export interface LifecycleAccess {
  case_id: string;
  status: string;
  closed_at: string | null;
  access_expires_at: string | null;
  accessible: boolean;
}

export interface PendingEndRequest {
  end_request_id: string | null;
  reason_code: EndReasonCode | null;
  status: "pending" | "none" | string;
  created_at: string | null;
}

export interface RespondEndBody {
  response: "confirm" | "appeal";
  appealReasonCode?: AppealReasonCode;
  note?: string;
}

export interface CreateAppealBody {
  caseId: string;
  reasonCode: AppealReasonCode;
  freeText?: string;
}

export interface CreateSurveyBody {
  caseId: string;
  overallRating: number;
  responseSpeedRating: number;
  behaviorRating: number;
  usefulnessRating: number;
  comment?: string;
}

export interface CreateReportBody {
  caseId: string;
  reportedUserId: string;
  reasonCode: ReportReasonCode;
  freeText?: string;
  messageId?: string;
}

export const consultationLifecycleApi = {
  /** Active, versioned lifecycle policy — never a client-invented number. */
  policy: () =>
    apiClient
      .get<LifecyclePolicy>(`${PREFIX}/policy`)
      .then((r) => r.data),

  /**
   * THE ONLY active checkout path. Creates a pending (not-yet-charged) order
   * and moves the case into the provider queue atomically on the server.
   */
  createPendingOrder: (body: CreatePendingOrderBody) => {
    const idempotencyKey = newIdempotencyKey();
    return apiClient
      .post<LifecycleRecord>(
        `${PREFIX}/checkout-intents`,
        {
          caseId: body.caseId,
          method: body.method,
          serviceTypeKey: body.serviceTypeKey,
          idempotencyKey,
        },
        { headers: { "Idempotency-Key": idempotencyKey } },
      )
      .then((r) => r.data);
  },

  /** Patient cancels before provider acceptance, with no charge. */
  cancelBeforeAcceptance: (caseId: string) =>
    apiClient
      .post<LifecycleRecord>(
        `${PREFIX}/cases/${caseId}/cancel`,
        {},
        { headers: { "Idempotency-Key": newIdempotencyKey() } },
      )
      .then((r) => r.data),

  /** Server-owned current Pro subscription (no invented plan/price/date). */
  currentSubscription: () =>
    apiClient
      .get<CurrentSubscription>(`${PREFIX}/subscriptions/me`)
      .then((r) => r.data),

  /** K03: records a policy-pending hold intent only; reserves nothing. */
  createWalletHold: (body: CreateWalletHoldBody) =>
    apiClient
      .post<LifecycleRecord>(`${PREFIX}/wallet-holds`, body, {
        headers: { "Idempotency-Key": newIdempotencyKey() },
      })
      .then((r) => r.data),

  /** Server-derived 72-hour access window. */
  access: (caseId: string) =>
    apiClient
      .get<LifecycleAccess>(`${PREFIX}/cases/${caseId}/access`)
      .then((r) => r.data),

  /** A pending provider end request for this patient's case, if any. */
  endRequest: (caseId: string) =>
    apiClient
      .get<PendingEndRequest>(`${PREFIX}/cases/${caseId}/end-request`)
      .then((r) => r.data),

  /** Patient confirmation OR appeal of a provider end request. */
  respondEnd: (endRequestId: string, body: RespondEndBody) =>
    apiClient
      .patch<LifecycleRecord>(`${PREFIX}/end-requests/${endRequestId}`, body)
      .then((r) => r.data),

  createAppeal: (body: CreateAppealBody) =>
    apiClient
      .post<LifecycleRecord>(
        `${PREFIX}/cases/${body.caseId}/appeals`,
        {
          caseId: body.caseId,
          reasonCode: body.reasonCode,
          freeText: body.freeText,
        },
        { headers: { "Idempotency-Key": newIdempotencyKey() } },
      )
      .then((r) => r.data),

  createSurvey: (body: CreateSurveyBody) =>
    apiClient
      .post<LifecycleRecord>(
        `${PREFIX}/cases/${body.caseId}/surveys`,
        {
          caseId: body.caseId,
          overallRating: body.overallRating,
          responseSpeedRating: body.responseSpeedRating,
          behaviorRating: body.behaviorRating,
          usefulnessRating: body.usefulnessRating,
          comment: body.comment,
        },
        { headers: { "Idempotency-Key": newIdempotencyKey() } },
      )
      .then((r) => r.data),

  createReport: (body: CreateReportBody) =>
    apiClient
      .post<LifecycleRecord>(
        `${PREFIX}/cases/${body.caseId}/reports`,
        {
          caseId: body.caseId,
          reportedUserId: body.reportedUserId,
          reasonCode: body.reasonCode,
          freeText: body.freeText,
          messageId: body.messageId,
        },
        { headers: { "Idempotency-Key": newIdempotencyKey() } },
      )
      .then((r) => r.data),
};
