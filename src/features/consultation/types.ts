/**
 * View-model types for the consultation module.
 *
 * The backend returns explicit response mappers (`response.mapper.ts`) for
 * cases/messages/attachments/consents and plain entity rows for commerce.
 * Where a projection is intentionally open (`Record<string, unknown>`) the
 * UI reads it through `utils/records.ts` and NEVER assumes a field exists.
 */

import type {
  CaseRecord,
  EmergencyNotice,
  Entitlements,
  PaymentMethod,
  ProPlan,
  UserSubscription,
} from "@/src/lib/api/endpoints";

export type {
  CaseRecord,
  EmergencyNotice,
  Entitlements,
  PaymentMethod,
  ProPlan,
  UserSubscription,
};

/** The only service type enabled by the frozen owner decision. */
export type EnabledServiceType = "pharmacist";

/** Never build UI for these: they are 501 / default-deny in the backend. */
export type OutOfScopeCapability =
  | "health_records"
  | "medication_review"
  | "realtime"
  | "voice"
  | "video"
  | "doctor_consultation";

export interface ConsultationDraft {
  question: string;
  topicId: string | null;
  intentId: string | null;
  priority: "standard" | "priority" | "guaranteed";
  method: PaymentMethod | null;
  answers: Record<string, unknown>;
}

export interface PaymentMethodOption {
  method: PaymentMethod;
  label: string;
  description: string;
  available: boolean;
  /** Persian, truthful reason shown when `available === false`. */
  unavailableReason: string | null;
}

export interface ConsultationNavParams {
  caseId: string;
}
