/**
 * Phase 2 Consultation-Bound Patient Data Sharing Consent & Immediate Revocation endpoints.
 * Matches YARA_BACKEND `DataSharingController` (`openapi-v1.yaml`).
 */

import { apiClient } from "../client";

export type DataScopeType =
  | "MEDICATIONS"
  | "MEDICATION_ADHERENCE"
  | "PRESCRIPTIONS"
  | "LAB_RESULTS"
  | "HEALTH_OBSERVATIONS"
  | "CLINICAL_HISTORY"
  | "ATTACHMENTS";

export type ConsentDecision = "APPROVE" | "PARTIALLY_APPROVED" | "REJECT";

export interface DecideDataAccessRequestBody {
  decision: ConsentDecision;
  approved_data_types?: DataScopeType[];
  approved_duration_hours?: number;
  note?: string;
}

export interface RevokeGrantBody {
  reason?: string;
}

export const dataSharingApi = {
  myOverview: () =>
    apiClient
      .get<{
        requests: Record<string, unknown>[];
        grants: Record<string, unknown>[];
      }>("/data-sharing/me")
      .then((r) => r.data),

  caseState: (caseId: string) =>
    apiClient
      .get<{
        case_id: string;
        requests: Record<string, unknown>[];
        grants: Record<string, unknown>[];
      }>(`/service-cases/${encodeURIComponent(caseId)}/data-sharing`)
      .then((r) => r.data),

  decideRequest: (
    caseId: string,
    requestId: string,
    body: DecideDataAccessRequestBody,
  ) =>
    apiClient
      .post<Record<string, unknown>>(
        `/service-cases/${encodeURIComponent(caseId)}/data-sharing/requests/${encodeURIComponent(requestId)}/decide`,
        body,
      )
      .then((r) => r.data),

  revokeGrant: (grantId: string, body: RevokeGrantBody = {}) =>
    apiClient
      .post<Record<string, unknown>>(
        `/data-sharing/grants/${encodeURIComponent(grantId)}/revoke`,
        body,
      )
      .then((r) => r.data),
};
