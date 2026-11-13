/**
 * Consultation cases / conversation / attachments / payment — `service-cases`.
 *
 * Contract source: `YARA_BACKEND/src/modules/service-case/controllers/
 * service-cases.controller.ts`, `dto/case.dto.ts`, `services/response.mapper.ts`,
 * `services/conversation.service.ts` and the converged subscription routes in
 * `unsupported-capability.controller.ts`.
 *
 * Rules encoded verbatim:
 *  - Every mutation carries a caller-supplied `Idempotency-Key` (REQUIRED on
 *    `POST /{id}/payment`).
 *  - `messageResponse` (POST) does NOT contain `content`; only
 *    `GET /{id}/messages` returns decrypted `content`.
 *  - `POST /{id}/payment/verify` forwards gateway fields for SERVER-SIDE
 *    verification. The client never interprets `status`/`signature` as success.
 *  - No health-record / realtime / voice / video route is exposed here:
 *    those are `CAPABILITY_OUT_OF_SCOPE` (501) in the frozen contract.
 */

import { apiClient } from "../client";

const PREFIX = "/service-cases";

export type CaseRecord = Record<string, unknown>;

export interface CreateCaseBody {
  serviceTypeKey?: string;
  topicId?: string;
  intentId?: string;
  /** Always allowed, with or without Topic/Intent. Max 8000 chars. */
  question: string;
  answers?: Record<string, unknown>;
  priority?: "standard" | "priority" | "guaranteed";
}

export interface UpdateCaseBody {
  topicId?: string | null;
  intentId?: string | null;
  question?: string;
  answers?: Record<string, unknown>;
}

export interface CaseListParams {
  page?: number;
  limit?: number;
  status?: string;
}

export interface CaseListResponse {
  items: CaseRecord[];
  total: number;
  page: number;
  limit: number;
}

export interface PagedResponse {
  items: CaseRecord[];
  total: number;
  page?: number;
  limit?: number;
}

export interface AttachmentUploadBody {
  declaredMimeType: string;
  fileName: string;
  contentBase64: string;
  intakeSessionId?: string;
  questionId?: string;
  documentType?: string;
}

export interface PaymentVerifyBody {
  paymentReference: string;
  authority?: string;
  status?: string;
  signature?: string;
  gatewayTimestamp?: string;
}

export interface GrantConsentBody {
  purpose: string;
  scopes: string[];
  requestedTtlMinutes: number;
}

export interface CaseQuotaResponse {
  case_id: string;
  eligible: boolean;
  remaining_quota: number;
  quota_consumed: boolean;
}

function withKey(key: string | undefined): { headers: Record<string, string> } | undefined {
  return key ? { headers: { "Idempotency-Key": key } } : undefined;
}

export const consultationCasesApi = {
  list: (params: CaseListParams = {}) =>
    apiClient
      .get<CaseListResponse>(PREFIX, { params })
      .then((r) => r.data),

  create: (body: CreateCaseBody, idempotencyKey?: string) =>
    apiClient
      .post<CaseRecord>(PREFIX, body, withKey(idempotencyKey))
      .then((r) => r.data),

  detail: (caseId: string) =>
    apiClient
      .get<CaseRecord>(`${PREFIX}/${encodeURIComponent(caseId)}`)
      .then((r) => r.data),

  update: (caseId: string, body: UpdateCaseBody, idempotencyKey?: string) =>
    apiClient
      .patch<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}`,
        body,
        withKey(idempotencyKey),
      )
      .then((r) => r.data),

  submit: (caseId: string, idempotencyKey?: string) =>
    apiClient
      .post<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/submit`,
        {},
        withKey(idempotencyKey),
      )
      .then((r) => r.data),

  timeline: (caseId: string, page = 1, limit = 20) =>
    apiClient
      .get<PagedResponse>(
        `${PREFIX}/${encodeURIComponent(caseId)}/timeline`,
        { params: { page, limit } },
      )
      .then((r) => r.data),

  assignment: (caseId: string) =>
    apiClient
      .get<CaseRecord>(`${PREFIX}/${encodeURIComponent(caseId)}/assignment`)
      .then((r) => r.data),

  refundStatus: (caseId: string, page = 1, limit = 20) =>
    apiClient
      .get<PagedResponse>(
        `${PREFIX}/${encodeURIComponent(caseId)}/refund-status`,
        { params: { page, limit } },
      )
      .then((r) => r.data),

  cancel: (caseId: string, reason: string | undefined, idempotencyKey?: string) =>
    apiClient
      .post<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/cancel`,
        reason ? { reason } : {},
        withKey(idempotencyKey),
      )
      .then((r) => r.data),

  complete: (caseId: string, idempotencyKey?: string) =>
    apiClient
      .post<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/complete`,
        {},
        withKey(idempotencyKey),
      )
      .then((r) => r.data),

  feedback: (
    caseId: string,
    body: { rating: number; comment?: string },
    idempotencyKey?: string,
  ) =>
    apiClient
      .post<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/feedback`,
        body,
        withKey(idempotencyKey),
      )
      .then((r) => r.data),

  grantConsent: (
    caseId: string,
    body: GrantConsentBody,
    idempotencyKey?: string,
  ) =>
    apiClient
      .post<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/consents`,
        body,
        withKey(idempotencyKey),
      )
      .then((r) => r.data),

  revokeConsent: (caseId: string, consentId: string, idempotencyKey?: string) =>
    apiClient
      .delete<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/consents/${encodeURIComponent(consentId)}`,
        withKey(idempotencyKey),
      )
      .then((r) => r.data),

  messages: (caseId: string, page = 1, limit = 20) =>
    apiClient
      .get<PagedResponse>(
        `${PREFIX}/${encodeURIComponent(caseId)}/messages`,
        { params: { page, limit } },
      )
      .then((r) => r.data),

  sendMessage: (caseId: string, content: string, idempotencyKey?: string) =>
    apiClient
      .post<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/messages`,
        { content },
        withKey(idempotencyKey),
      )
      .then((r) => r.data),

  replyToFollowUp: (caseId: string, content: string, idempotencyKey?: string) =>
    apiClient
      .post<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/follow-ups/replies`,
        { content },
        withKey(idempotencyKey),
      )
      .then((r) => r.data),

  listAttachments: (caseId: string) =>
    apiClient
      .get<CaseRecord[]>(`${PREFIX}/${encodeURIComponent(caseId)}/attachments`)
      .then((r) => r.data),

  uploadAttachment: (
    caseId: string,
    body: AttachmentUploadBody,
    idempotencyKey?: string,
  ) =>
    apiClient
      .post<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/attachments`,
        body,
        withKey(idempotencyKey),
      )
      .then((r) => r.data),

  attachmentSignedUrl: (caseId: string, attachmentId: string) =>
    apiClient
      .get<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/attachments/${encodeURIComponent(attachmentId)}`,
      )
      .then((r) => r.data),

  attachmentContentUrl: (caseId: string, attachmentId: string, token: string) =>
    `${PREFIX}/${encodeURIComponent(caseId)}/attachments/${encodeURIComponent(attachmentId)}/content?token=${encodeURIComponent(token)}`,

  paymentStatus: (caseId: string) =>
    apiClient
      .get<CaseRecord>(`${PREFIX}/${encodeURIComponent(caseId)}/payment`)
      .then((r) => r.data),

  initiatePayment: (caseId: string, idempotencyKey: string) =>
    apiClient
      .post<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/payment`,
        {},
        { headers: { "Idempotency-Key": idempotencyKey } },
      )
      .then((r) => r.data),

  verifyPayment: (caseId: string, body: PaymentVerifyBody) =>
    apiClient
      .post<{ payment: CaseRecord; case_status: string }>(
        `${PREFIX}/${encodeURIComponent(caseId)}/payment/verify`,
        body,
      )
      .then((r) => r.data),

  caseQuotaStatus: (caseId: string) =>
    apiClient
      .get<CaseQuotaResponse>(
        `${PREFIX}/${encodeURIComponent(caseId)}/subscription`,
      )
      .then((r) => r.data),

  consumeCaseQuota: (caseId: string, idempotencyKey: string) =>
    apiClient
      .post<CaseRecord>(
        `${PREFIX}/${encodeURIComponent(caseId)}/subscription`,
        {},
        { headers: { "Idempotency-Key": idempotencyKey } },
      )
      .then((r) => r.data),
};
