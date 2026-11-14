/**
 * Phase 3 Safety Layer & Care Matching Engine endpoints for YARA_APP.
 * Aligned strictly with YARA_BACKEND MatchingController & SafetyController DTOs.
 */

import { apiClient } from "../client";
import type { AnswerStatus } from "./intake";

export type CareRequestMode =
  | "SMART_INSTANT"
  | "SMART_SHORTLIST"
  | "SPECIFIC_PROVIDER"
  | "GUIDED_ROUTING"
  | "CONTINUITY_OF_CARE";

export type ProviderCategoryScope = "doctor" | "pharmacist" | "any_eligible";

export type SafetyRoutingPath =
  | "EMERGENCY"
  | "URGENT_CLINICAL_REVIEW"
  | "ROUTINE";

export type SafetyRoutingOutcome = SafetyRoutingPath;

export type PatientAgeBand = "under_18" | "18_39" | "40_64" | "65_plus";

export interface PreIntakeGuidanceDto {
  guidance_key: string;
  country_code: string;
  emergency_number: string;
  ai_execution_mode: string;
  not_diagnostic_or_emergency_notice_fa: string;
  red_flag_examples_fa: string[];
  requires_acknowledgment: boolean;
}

export interface SafetyFollowupDto {
  followup_id: string;
  service_case_id: string;
  followup_type: string;
  status: string;
  warning_signs_fa: string;
  action_plan_fa: string;
  patient_reported_deterioration?: boolean;
  patient_response_notes?: string | null;
  responded_at?: string | null;
}

export interface SafetyEvaluationResultDto {
  assessment_id: string;
  routing_path: SafetyRoutingPath;
  safety_disposition: string;
  matching_permitted: boolean;
}

export interface SafetyAnswerSignalBody {
  question_key: string;
  answer_status: AnswerStatus;
  value?: unknown;
  safety_critical?: boolean;
  required?: boolean;
}

export interface CreateCareRequestBody {
  request_mode: CareRequestMode;
  requested_provider_type?: ProviderCategoryScope;
  intake_session_id?: string;
  topic_id?: string;
  physical_country_code: string;
  /** Phase 3 Final Gap Closure: client-generated dedupe key (also sent as header). */
  idempotency_key?: string;
  service_modality?:
    | "text_consultation"
    | "phone_consultation"
    | "video_consultation"
    | "in_person"
    | "unsure";
  target_provider_user_id?: string;
  target_public_profile_id?: string;
  preferred_slot_id?: string;
  required_language?: string;
  patient_age_band?: PatientAgeBand;
  required_specialty_key?: string;
  pre_intake_acknowledged?: boolean;
  beneficiary_user_id?: string;
  acting_as_proxy?: boolean;
  patient_preferences?: Record<string, unknown>;
  answers?: SafetyAnswerSignalBody[];
  emergency_red_flags?: string[];
  urgency_declared?: "routine" | "urgent" | "unsure" | "emergency_flagged";
  auto_evaluate?: boolean;
  medication_context_requested?: boolean;
  health_record_context_requested?: boolean;
}

export interface EvaluateCareRequestBody {
  emergency_red_flags?: string[];
  answers?: SafetyAnswerSignalBody[];
  urgency_declared?: "routine" | "urgent" | "unsure" | "emergency_flagged";
}

export interface CareShortlistItemDto {
  provider_user_id: string;
  provider_type: "doctor" | "pharmacist";
  rank_position: number | null;
  total_score: number;
  public_profile_id?: string | null;
  display_name?: string | null;
  headline?: string | null;
  city?: string | null;
  specialties?: string[];
  verified_specialties?: string[];
  declared_interests?: string[];
  experience_summary?: string | null;
  languages?: string[];
  price_minor?: number | null;
  currency?: string | null;
  reasons_fa?: string[];
  score_breakdown?: Record<string, unknown>;
  next_slot_id?: string | null;
  next_slot_starts_at?: string | null;
  next_slot_ends_at?: string | null;
}

export interface CareMatchOfferDto {
  offer_id: string;
  provider_type: "doctor" | "pharmacist";
  allocation_mode: string;
  sequence_no: number;
  status: string;
  expires_at: string;
  patient_confirm_expires_at?: string | null;
  /** Phase 3 Final Gap Closure: verified provider presentation (no PII). */
  provider_user_id?: string | null;
  provider_display_name?: string | null;
  provider_public_profile_id?: string | null;
  provider_verified_specialties?: string[] | null;
  provider_service_pricing?: {
    price_minor?: number | null;
    currency?: string | null;
    duration_minutes?: number | null;
  } | null;
}

export interface CareAssignmentDto {
  assignment_id: string;
  care_request_id: string;
  provider_type: "doctor" | "pharmacist";
  status: string;
  service_case_id?: string | null;
  pre_connection_verified_at?: string | null;
  pre_connection_checks?: Record<string, unknown> | null;
}

export interface CareRequestDto {
  care_request_id: string;
  request_number?: string;
  request_mode: CareRequestMode;
  requested_provider_type: ProviderCategoryScope;
  physical_country_code: string;
  service_modality: string;
  status: string;
  safety_routing_path?: SafetyRoutingPath | null;
  latest_safety_assessment_id?: string | null;
  created_at?: string;
}

export interface HydratedCareRequestDto {
  care_request: CareRequestDto;
  safety_assessment?: SafetyEvaluationResultDto | null;
  safety_layers?: Record<string, unknown>[];
  emergency_notice_fa?: string | null;
  emergency_notice_en?: string | null;
  shortlist: CareShortlistItemDto[];
  latest_offer?: CareMatchOfferDto | null;
  assignment?: CareAssignmentDto | null;
}

export type CareMatchCandidateDto = CareShortlistItemDto;
export type CareRequestDetailDto = HydratedCareRequestDto;
export type EvaluateAndMatchResponseDto = HydratedCareRequestDto;

export interface ProviderSelectionEligibilityDto {
  provider_type: string;
  public_profile_id: string;
  display_name: string;
  safety_evaluation_required: boolean;
  eligible_for_specific_selection: boolean;
  reasons: string[];
  available_slots_count: number;
  available_slots: {
    slot_id: string;
    modality: string;
    starts_at: string;
    ends_at: string;
  }[];
}

export const careMatchingApi = {
  async checkProviderEligibilityByProfile(
    profileId: string,
  ): Promise<ProviderSelectionEligibilityDto> {
    const { data } = await apiClient.get<ProviderSelectionEligibilityDto>(
      `/matching/providers/by-profile/${profileId}/eligibility`,
    );
    return data;
  },

  async createCareRequest(
    body: CreateCareRequestBody,
  ): Promise<HydratedCareRequestDto> {
    const { data } = await apiClient.post<HydratedCareRequestDto>(
      "/matching/care-requests",
      body,
      body.idempotency_key
        ? { headers: { "Idempotency-Key": body.idempotency_key } }
        : undefined,
    );
    return data;
  },

  async listCareRequests(): Promise<CareRequestDto[]> {
    const { data } = await apiClient.get<CareRequestDto[]>(
      "/matching/care-requests",
    );
    return Array.isArray(data) ? data : [];
  },

  async getCareRequest(careRequestId: string): Promise<HydratedCareRequestDto> {
    const { data } = await apiClient.get<HydratedCareRequestDto>(
      `/matching/care-requests/${careRequestId}`,
    );
    return data;
  },

  async evaluateAndMatch(
    careRequestId: string,
    body: EvaluateCareRequestBody,
  ): Promise<HydratedCareRequestDto> {
    const { data } = await apiClient.post<HydratedCareRequestDto>(
      `/matching/care-requests/${careRequestId}/evaluate-and-match`,
      body,
    );
    return data;
  },

  async selectShortlistCandidate(
    careRequestId: string,
    body: { provider_user_id: string; slot_id?: string },
  ): Promise<HydratedCareRequestDto> {
    const { data } = await apiClient.post<HydratedCareRequestDto>(
      `/matching/care-requests/${careRequestId}/shortlist/select`,
      body,
    );
    return data;
  },

  async patientConfirmOffer(
    offerId: string,
    body: { decision: "CONFIRM" | "DECLINE"; reason?: string },
  ): Promise<HydratedCareRequestDto> {
    const { data } = await apiClient.post<HydratedCareRequestDto>(
      `/matching/offers/${offerId}/patient-confirm`,
      body,
    );
    return data;
  },

  async cancelCareRequest(
    careRequestId: string,
    reason?: string,
  ): Promise<HydratedCareRequestDto> {
    const { data } = await apiClient.post<HydratedCareRequestDto>(
      `/matching/care-requests/${careRequestId}/cancel`,
      { reason },
    );
    return data;
  },

  async startCareSession(assignmentId: string): Promise<{
    assignment: CareAssignmentDto;
    service_case?: { case_id: string; case_number: string };
  }> {
    const { data } = await apiClient.post(
      `/matching/assignments/${assignmentId}/start-session`,
    );
    return data;
  },

  async getPreIntakeGuidance(): Promise<PreIntakeGuidanceDto> {
    const { data } = await apiClient.get<PreIntakeGuidanceDto>(
      "/safety/pre-intake-guidance",
    );
    return data;
  },

  async reportInSessionDeterioration(
    serviceCaseId: string,
    body: {
      severity?: "HIGH" | "CRITICAL";
      deterioration_signals: string[];
      notes_non_phi?: string;
    },
  ): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post(
      `/safety/sessions/${serviceCaseId}/deterioration`,
      body,
    );
    return data;
  },

  async getSessionFollowups(serviceCaseId: string): Promise<SafetyFollowupDto[]> {
    const { data } = await apiClient.get<SafetyFollowupDto[]>(
      `/safety/sessions/${serviceCaseId}/followups`,
    );
    return Array.isArray(data) ? data : [];
  },

  async respondFollowup(
    followupId: string,
    body: { deterioration_reported: boolean; patient_response_notes?: string },
  ): Promise<SafetyFollowupDto> {
    const { data } = await apiClient.post<SafetyFollowupDto>(
      `/safety/followups/${followupId}/respond`,
      body,
    );
    return data;
  },

  async reportSafetyComplaint(body: {
    care_request_id?: string;
    service_case_id?: string;
    severity?: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
    summary_non_phi: string;
  }): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post("/safety/incidents/report", body);
    return data;
  },

  // ── Phase 3 Final Gap Closure: preferences / history / cancel / availability ──

  async updateCareRequestPreferences(
    careRequestId: string,
    body: {
      preferred_language?: string;
      required_language?: string;
      patient_age_band?: PatientAgeBand;
      required_specialty_key?: string;
      physical_city?: string;
      patient_preferences?: Record<string, unknown>;
      preferred_slot_id?: string;
    },
  ): Promise<HydratedCareRequestDto> {
    const { data } = await apiClient.patch<HydratedCareRequestDto>(
      `/matching/care-requests/${careRequestId}/preferences`,
      body,
    );
    return data;
  },

  async getCareRequestHistory(careRequestId: string): Promise<{
    care_request: CareRequestDto;
    matching_runs: Record<string, unknown>[];
    offers: CareMatchOfferDto[];
    assignments: CareAssignmentDto[];
    decisions: Record<string, unknown>[];
    events: Record<string, unknown>[];
  }> {
    const { data } = await apiClient.get(
      `/matching/care-requests/${careRequestId}/history`,
    );
    return data;
  },

  async cancelAssignment(
    assignmentId: string,
    reason?: string,
  ): Promise<CareAssignmentDto> {
    const { data } = await apiClient.post<CareAssignmentDto>(
      `/matching/assignments/${assignmentId}/cancel`,
      { reason },
    );
    return data;
  },

  async getProviderAvailability(providerUserId: string): Promise<{
    provider_user_id: string;
    slots: {
      slot_id: string;
      modality: string;
      starts_at: string;
      ends_at: string;
      status: string;
    }[];
    windows: {
      window_id: string;
      weekday: number;
      start_minute: number;
      end_minute: number;
      modality: string;
      active: boolean;
    }[];
  }> {
    const { data } = await apiClient.get(
      `/matching/providers/${providerUserId}/availability`,
    );
    return data;
  },
};
