/**
 * Consultation commerce — patient slice of `/consultation-commerce`.
 *
 * Contract source: `YARA_BACKEND/src/modules/consultation-commerce/controllers/
 * patient.controller.ts`, `dto/commerce.dto.ts`, `services/checkout.service.ts`,
 * `services/wallet.service.ts`, `services/medical-file.service.ts`,
 * `services/emergency-notice.service.ts` and `constants.ts`.
 *
 * Frozen facts the UI must never reinterpret:
 *  - `*_minor` values are IRR (rial); 1 toman = 10 IRR (display only).
 *  - `free_trial` and `pro_quota` are NOT money; they are separate balances.
 *  - `notice_text_fa === null` means legal approval is pending. No local copy
 *    may replace it.
 *  - `cash-top-ups` is fail-closed until a real PSP + signed callback exist.
 *  - `viewer-grants` fails with `VIEWER_TTL_NOT_CONFIGURED` until the admin
 *    configures `viewer_ttl_seconds`. No direct download exists.
 */

import { apiClient } from "../client";

const PREFIX = "/consultation-commerce";

export type CommerceRecord = Record<string, unknown>;

export type PaymentMethod = "free_trial" | "pro_quota" | "cash" | "compensatory";

export interface Entitlements {
  cash_minor: number;
  compensatory_minor: number;
  free_trial: number;
  pro_quota: number;
  currency: string;
  trial_wiped_by_pro: boolean;
  emergency: {
    warning_required: boolean;
    notice_text_fa: string | null;
    legal_approval_pending: boolean;
    automatic_detection: boolean;
    immediate_response_promise: boolean;
  };
  allowed_file_mime_types: string[];
  open_decisions: string[];
}

/** Append-only patient wallet ledger row returned by the backend. */
export interface WalletLedgerEntry {
  entry_id: string;
  wallet_id: string;
  user_id: string;
  balance_type: "cash" | "compensatory" | (string & {});
  direction: "credit" | "debit";
  amount_minor: number;
  reason: string;
  reference_type: string | null;
  reference_id: string | null;
  idempotency_key: string;
  policy_snapshot: Record<string, unknown>;
  created_at: string;
}

export interface WalletTransactionPage {
  items: WalletLedgerEntry[];
  total: number;
}

export interface EmergencyNotice {
  warning_required: boolean;
  notice_text_fa: string | null;
  legal_approval_pending: boolean;
  automatic_emergency_detection: boolean;
  smart_triage: boolean;
  emergency_connection: boolean;
  immediate_response_promise: boolean;
  future_capability_requires_medical_legal_operational_approval: boolean;
}

export interface CreateOrderBody {
  caseId: string;
  method: PaymentMethod;
  /** `pharmacist` is the only enabled service type; `doctor` is disabled. */
  serviceTypeKey: "pharmacist" | "doctor";
  idempotencyKey: string;
}

export interface TopUpBody {
  amountMinor: number;
  paymentReference: string;
  authority?: string | null;
  signature?: string | null;
  gatewayTimestamp?: string | null;
  idempotencyKey: string;
}

export interface ViewerGrantBody {
  caseId: string;
  attachmentId: string;
  mimeType: string;
}

export const consultationCommerceApi = {
  /** Full entitlement summary (also used by the wallet screen). */
  entitlements: () =>
    apiClient
      .get<Entitlements>(`${PREFIX}/entitlements`)
      .then((r) => r.data),

  /** Same projection as `entitlements` (controller delegates to it). */
  wallet: () =>
    apiClient.get<Entitlements>(`${PREFIX}/wallet`).then((r) => r.data),

  /** Read-only, append-only ledger history; never a mutable balance projection. */
  walletTransactions: () =>
    apiClient
      .get<WalletTransactionPage>(`${PREFIX}/wallet/transactions`)
      .then((r) => r.data),

  emergencyNotice: () =>
    apiClient
      .get<EmergencyNotice>(`${PREFIX}/emergency-notice`)
      .then((r) => r.data),

  /** Explicit payment-method choice + immutable policy snapshot. */
  createOrder: (body: CreateOrderBody) =>
    apiClient
      .post<CommerceRecord>(
        `${PREFIX}/checkout-intents`,
        {
          caseId: body.caseId,
          method: body.method,
          serviceTypeKey: body.serviceTypeKey,
          idempotencyKey: body.idempotencyKey,
        },
        { headers: { "Idempotency-Key": body.idempotencyKey } },
      )
      .then((r) => r.data),

  /** Server-side callback verification only; never a client-side success claim. */
  topUpCash: (body: TopUpBody) =>
    apiClient
      .post<{ status: string; gateway: string }>(
        `${PREFIX}/cash-top-ups`,
        {
          amountMinor: body.amountMinor,
          paymentReference: body.paymentReference,
          authority: body.authority ?? null,
          signature: body.signature ?? null,
          gatewayTimestamp: body.gatewayTimestamp ?? null,
          idempotencyKey: body.idempotencyKey,
        },
        { headers: { "Idempotency-Key": body.idempotencyKey } },
      )
      .then((r) => r.data),

  /** Case-bound, short-lived viewer grant. `mode` is viewer-only, never download. */
  issueViewerGrant: (body: ViewerGrantBody) =>
    apiClient
      .post<CommerceRecord>(`${PREFIX}/medical-files/viewer-grants`, body)
      .then((r) => r.data),
};
