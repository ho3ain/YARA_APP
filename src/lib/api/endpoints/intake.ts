/**
 * Phase 2 Care Matching Wizard & Dynamic Clinical Intake endpoints.
 * Matches YARA_BACKEND `IntakePatientController` (`openapi-v1.yaml`).
 */

import { apiClient } from "../client";

export type RequesterType = "self" | "representative";
export type UrgencyLevel = "routine" | "urgent" | "emergency_flagged";
export type ServiceModality =
  | "text_consultation"
  | "phone_consultation"
  | "video_consultation"
  | "in_person"
  | "unsure";

export type DependentRelationshipType =
  | "family_member"
  | "authorized_rep"
  | "supporter";

export type AnswerStatus =
  | "ANSWERED"
  | "NONE_OF_THE_ABOVE"
  | "UNKNOWN"
  | "NOT_ANSWERED"
  | "DECLINED"
  | "INVALIDATED";

export type ClientEditableAnswerStatus = Exclude<AnswerStatus, "INVALIDATED">;

export interface SupportedCountryItem {
  country_code: string;
  name_fa: string;
  name_en: string;
  dial_code?: string | null;
  service_allowed: boolean;
  requires_additional_notice: boolean;
  notice_fa?: string | null;
  notice_en?: string | null;
  sort_order: number;
  active: boolean;
  phase3_jurisdiction_active?: boolean;
}

export interface IntakeSessionSummary {
  session_id: string;
  status: string;
  topic_id?: string | null;
  topic_name_fa?: string | null;
  topic_name_en?: string | null;
  pinned_questionnaire_version?: number | null;
  physical_country_code?: string | null;
  answered_count?: number;
  invalidated_count?: number;
  total_questions?: number;
  age_band?: string | null;
  case_id?: string | null;
  updated_at?: string;
}

export interface IntakeAttachmentRecord {
  attachment_id: string;
  case_id: string;
  intake_session_id?: string | null;
  question_id?: string | null;
  document_type?: string | null;
  file_name?: string | null;
  declared_mime_type?: string | null;
  detected_mime_type?: string | null;
  scan_state?: string | null;
  byte_size?: number;
  size_bytes?: number;
  created_at?: string;
}

export interface IntakeQuestionOption {
  key?: string;
  value?: string;
  label_fa?: string;
  label_en?: string;
}

export interface IntakeSpecialOptions {
  none_of_the_above?: boolean;
  unknown?: boolean;
  declined?: boolean;
}

export interface IntakePinnedQuestion {
  question_id: string;
  question_key: string;
  version: number;
  label_fa: string;
  label_en?: string | null;
  help_text_fa?: string | null;
  help_text_en?: string | null;
  question_type:
    | "SINGLE_SELECT"
    | "MULTI_SELECT"
    | "BOOLEAN"
    | "NUMBER"
    | "SCALE"
    | "DATE"
    | "DATETIME"
    | "DURATION"
    | "SHORT_TEXT"
    | "LONG_TEXT"
    | "FILE_DOCUMENT_REFERENCE"
    | "STRUCTURED_GROUP";
  options?: IntakeQuestionOption[];
  special_options?: IntakeSpecialOptions;
  validation_rules?: Record<string, unknown>;
  visibility_rule?: Record<string, unknown> | null;
  section_key?: string;
  sort_order: number;
  required: boolean;
  effective_required?: boolean;
  visible?: boolean;
}

export interface PublishedTopicSummary {
  topic_id: string;
  domain: string;
  key: string;
  name_fa: string;
  name_en?: string | null;
  description_fa?: string | null;
  topic_scope: string;
  service_type_keys: string[];
  required_provider_types: string[];
  allowed_document_types: string[];
  safety_rule_config?: Record<string, unknown> | null;
  requires_clinical_intake: boolean;
  out_of_scope: boolean;
  catalog_active?: boolean;
  linked_questionnaire?: {
    questionnaire_id: string;
    questionnaire_key: string;
    version: number;
    title_fa: string;
    title_en?: string | null;
  } | null;
}

export interface IntakeTopicsResponse {
  topics: PublishedTopicSummary[];
  available_modalities?: ServiceModality[];
  ai_boundary?: { enabled: boolean; mode?: string };
}

export interface IntakeSubjectsResponse {
  self_patient: {
    patient_id: string;
    first_name: string | null;
    last_name: string | null;
    age_band?: string | null;
    gender?: string | null;
  } | null;
  represented_patients: {
    connection_id: string;
    relationship_type?: string | null;
    patient_id: string;
    first_name: string | null;
    last_name: string | null;
    nickname?: string | null;
    gender?: string | null;
    age_band?: string | null;
    has_own_account?: boolean;
  }[];
}

export interface CreateDependentBody {
  first_name: string;
  last_name: string;
  date_of_birth?: string;
  gender?: string;
  nickname?: string;
  relationship_type?: DependentRelationshipType;
}

export interface CompatibilityCheckBody {
  requester_type: RequesterType;
  actual_patient_id?: string;
  topic_id?: string;
  topic_unsure?: boolean;
  urgency_level: UrgencyLevel;
  service_modality: ServiceModality;
  physical_country_code: string;
  preferred_language?: string;
  target_provider_user_id?: string;
  emergency_red_flags?: string[];
  accessibility_requirements?: string[];
}

export interface StartIntakeWizardBody extends CompatibilityCheckBody {
  red_flag_acknowledged?: boolean;
  age_band?: string;
  biological_sex_category?: string;
  dependent_patient?: CreateDependentBody;
}

export interface IntakeAnswerItemBody {
  question_id: string;
  answer_status: ClientEditableAnswerStatus;
  value?: unknown;
  change_reason?: string;
}

export interface UploadIntakeAttachmentBody {
  declaredMimeType: string;
  fileName: string;
  contentBase64: string;
  questionId?: string;
  documentType?: string;
}

export interface SubmitIntakeSessionBody {
  confirm_accuracy: boolean;
  consent_granted: boolean;
  purpose?: string;
  summary_note?: string;
  service_type_key?: string;
}

function withIdempotency(key: string | undefined) {
  return key ? { headers: { "Idempotency-Key": key } } : undefined;
}

export const intakeApi = {
  topics: () =>
    apiClient.get<IntakeTopicsResponse>("/intake/topics").then((r) => r.data),

  countries: () =>
    apiClient
      .get<SupportedCountryItem[]>("/intake/countries")
      .then((r) => r.data),

  subjects: () =>
    apiClient.get<IntakeSubjectsResponse>("/intake/subjects").then((r) => r.data),

  createDependent: (body: CreateDependentBody) =>
    apiClient
      .post<Record<string, unknown>>("/intake/dependents", body)
      .then((r) => r.data),

  checkCompatibility: (body: CompatibilityCheckBody) =>
    apiClient
      .post<Record<string, unknown>>("/intake/compatibility/check", body)
      .then((r) => r.data),

  compatibleProviders: (params: {
    topic_id?: string;
    physical_country_code?: string;
    service_type_key?: string;
    service_modality?: ServiceModality;
  }) =>
    apiClient
      .get<Record<string, unknown>[]>("/intake/providers/compatible", { params })
      .then((r) => r.data),

  startWizard: (body: StartIntakeWizardBody, idempotencyKey?: string) =>
    apiClient
      .post<Record<string, unknown>>(
        "/intake/wizard/start",
        body,
        withIdempotency(idempotencyKey),
      )
      .then((r) => r.data),

  listSessions: () =>
    apiClient
      .get<IntakeSessionSummary[]>("/intake/sessions")
      .then((r) => r.data),

  getSession: (sessionId: string) =>
    apiClient
      .get<Record<string, unknown>>(
        `/intake/sessions/${encodeURIComponent(sessionId)}`,
      )
      .then((r) => r.data),

  saveAnswers: (
    sessionId: string,
    answers: IntakeAnswerItemBody[],
    idempotencyKey?: string,
  ) =>
    apiClient
      .put<Record<string, unknown>>(
        `/intake/sessions/${encodeURIComponent(sessionId)}/answers`,
        { answers },
        withIdempotency(idempotencyKey),
      )
      .then((r) => r.data),

  listSessionAttachments: (sessionId: string) =>
    apiClient
      .get<IntakeAttachmentRecord[]>(
        `/intake/sessions/${encodeURIComponent(sessionId)}/attachments`,
      )
      .then((r) => r.data),

  uploadSessionAttachment: (
    sessionId: string,
    body: UploadIntakeAttachmentBody,
    idempotencyKey?: string,
  ) =>
    apiClient
      .post<Record<string, unknown>>(
        `/intake/sessions/${encodeURIComponent(sessionId)}/attachments`,
        body,
        withIdempotency(idempotencyKey),
      )
      .then((r) => r.data),

  getRevisions: (sessionId: string) =>
    apiClient
      .get<Record<string, unknown>[]>(
        `/intake/sessions/${encodeURIComponent(sessionId)}/revisions`,
      )
      .then((r) => r.data),

  submitSession: (
    sessionId: string,
    body: SubmitIntakeSessionBody,
    idempotencyKey?: string,
  ) =>
    apiClient
      .post<Record<string, unknown>>(
        `/intake/sessions/${encodeURIComponent(sessionId)}/submit`,
        body,
        withIdempotency(idempotencyKey),
      )
      .then((r) => r.data),
};
