import { apiClient } from "../client";

const MEDICATION_PREFIX = "/medication";

export type MedicationConditionState =
  | "CATALOG"
  | "PREFER_NOT_TO_SAY"
  | "OTHER";

export interface CatalogMedication {
  medication_id: string;
  name: string;
  generic_name?: string | null;
  brand_name?: string | null;
  dosage_form?: string | null;
  manufacturer?: string | null;
  strength?: string | null;
}

/** Exact page returned by GET /medication/catalog. */
export interface CatalogMedicationPage {
  items: CatalogMedication[];
  total: number;
  limit: number;
  offset: number;
}

export interface MedicalCondition {
  condition_id: string;
  name: string;
  category?: string | null;
}

export interface CreatePatientMedicationRequest {
  client_id?: string;
  medication_id?: string;
  custom_name?: string;
  is_active?: boolean;
  condition_state?: MedicationConditionState;
  condition_id?: string;
  condition_custom?: string;
  intake_advice?: string | null;
  appearance_icon?: string | null;
  appearance_color?: string | null;
  critical_reminder_enabled?: boolean;
}

export interface PatientMedicationResponse {
  patient_medication_id: string;
  client_id?: string | null;
  patient_id: string;
  medication_id: string | null;
  custom_name: string | null;
  is_active: boolean;
  condition_state: MedicationConditionState;
  condition_id: string | null;
  condition_custom: string | null;
  intake_advice?: string | null;
  appearance_icon?: string | null;
  appearance_color?: string | null;
  critical_reminder_enabled?: boolean;
  medication?: CatalogMedication | null;
  condition?: MedicalCondition | null;
  created_at: string;
  updated_at: string;
}

export interface CreateMedicationPlanRequest {
  client_id?: string;
  patient_medication_id: string;
  start_date?: string;
  end_date?: string | null;
  plan_type: string; // "ONCE_DAILY", "TWICE_DAILY", "AS_NEEDED", "INTERVAL", "MULTIPLE_TIMES", "SPECIFIC_DAYS", "CYCLIC", "DAILY"
  frequency_count?: number;
  frequency_unit?: string; // "HOUR", "DAY", "WEEK", "MONTH"
  specific_days?: string[];
  time_of_day?: string[]; // "HH:mm"
  weekend_days?: string[] | null;
  weekend_time_of_day?: string[] | null;
  cycle_on_days?: number;
  cycle_off_days?: number;
  condition?: string;
  quantity_per_dose?: string;
}

export interface MedicationPlanResponse {
  plan_id: string;
  client_id?: string | null;
  patient_medication_id: string;
  start_date: string;
  end_date?: string | null;
  plan_type: string;
  frequency_count?: number | null;
  frequency_unit?: string | null;
  specific_days?: string[] | null;
  time_of_day?: string[] | null;
  weekend_days?: string[] | null;
  weekend_time_of_day?: string[] | null;
  cycle_on_days?: number | null;
  cycle_off_days?: number | null;
  condition?: string | null;
  quantity_per_dose?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type UpdatePatientMedicationRequest = Partial<
  Omit<CreatePatientMedicationRequest, "client_id">
> & { expected_updated_at?: string };

export type UpdateMedicationPlanRequest = Partial<
  Omit<CreateMedicationPlanRequest, "client_id">
> & { expected_updated_at?: string };

export interface MedicationInventoryResponse {
  inventory_id: string;
  patient_medication_id: string;
  initial_count: number;
  remaining_count: number;
  refill_threshold: number;
  refill_reminder_enabled?: boolean;
  last_updated_count?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface MedicationInventorySettingsRequest {
  refill_threshold?: number;
  refill_reminder_enabled?: boolean;
  expected_updated_at?: string;
}

export type MedicationInventoryEventType =
  | "initial_setup"
  | "package_added"
  | "manual_adjustment"
  | "consumption";

export interface MedicationInventoryEventResponse {
  event_id: string;
  inventory_id: string;
  patient_medication_id: string;
  client_event_id?: string | null;
  event_type: MedicationInventoryEventType;
  quantity_delta: number;
  resulting_remaining_count: number;
  note?: string | null;
  created_by_user_id?: string | null;
  created_at: string;
}

export interface ApplyMedicationInventoryEventResponse {
  inventory: MedicationInventoryResponse;
  event: MedicationInventoryEventResponse;
  replayed: boolean;
}

export interface CreateMedicationInventoryEventRequest {
  client_event_id: string;
  event_type: "package_added" | "manual_adjustment";
  /** Positive whole-unit delta for package_added (or use package_quantity × package_count). */
  quantity_delta?: number;
  package_quantity?: number;
  package_count?: number;
  target_remaining_count?: number;
  expected_remaining_count?: number;
  note?: string | null;
}

/**
 * ⚠️ The backend PatientContextQueryDto expects `patient_id` (snake_case).
 * Sending `patientId` was silently ignored and the actor's own patient was
 * used instead — which hides caregiver-managed bugs. Always use this key.
 */
type PatientContextParams = { patient_id?: string };

export const medicationApi = {
  /**
   * Search Medication Catalog
   * GET /medication/catalog
   */
  searchCatalog: (q: string, limit = 20) =>
    apiClient
      .get<CatalogMedicationPage>(`${MEDICATION_PREFIX}/catalog`, {
        params: { q, limit },
      })
      .then((r) => r.data),

  /**
   * Search Medical Conditions
   * GET /conditions
   */
  listCatalogIndications: (medicationId: string) =>
    apiClient.get<MedicalCondition[]>(`${MEDICATION_PREFIX}/catalog/${encodeURIComponent(medicationId)}/conditions`).then((r) => r.data),

  searchConditions: (q: string, limit = 20) =>
    apiClient
      .get<MedicalCondition[]>(`/conditions`, { params: { q, limit } })
      .then((r) => r.data),

  /**
   * List Patient Medications
   * GET /medication/my
   */
  listPatientMedications: (patientId?: string) =>
    apiClient
      .get<PatientMedicationResponse[]>(`${MEDICATION_PREFIX}/my`, {
        params: { patient_id: patientId } as PatientContextParams,
      })
      .then((r) => r.data),

  /**
   * Create Patient Medication
   * POST /medication/my
   *
   * Response body: `{ medication: PatientMedicationResponse, interactionWarnings: [] }`
   */
  createPatientMedication: (
    patientId: string | undefined,
    payload: CreatePatientMedicationRequest,
    idempotencyKey?: string
  ) =>
    apiClient
      .post<{ medication: PatientMedicationResponse }>(
        `${MEDICATION_PREFIX}/my`,
        payload,
        {
          params: { patient_id: patientId } as PatientContextParams,
          headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
        }
      )
      .then((r) => r.data.medication),

  /**
   * Create Medication Plan
   * POST /medication/my/plans
   *
   * The backend creates the linked Reminder + 30-day occurrence horizon in
   * the same operation (one source of truth) — the client must NOT also
   * call /reminders for medication plans.
   */
  createMedicationPlan: (
    patientId: string | undefined,
    payload: CreateMedicationPlanRequest,
    idempotencyKey?: string
  ) =>
    apiClient
      .post<MedicationPlanResponse>(
        `${MEDICATION_PREFIX}/my/plans`,
        payload,
        {
          params: { patient_id: patientId } as PatientContextParams,
          headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
        }
      )
      .then((r) => r.data),

  /**
   * Preview the next scheduled doses (backend engine — the FE never
   * computes occurrences).
   * POST /medication/my/plans/schedule-preview -> 200
   */
  previewMedicationSchedule: (
    patientId: string | undefined,
    payload: import("@/src/features/reminder/engine/medicationPlanMapper").MedicationSchedulePreviewRequest
  ) =>
    apiClient
      .post<
        import("@/src/features/reminder/engine/medicationPlanMapper").SchedulePreviewResponse
      >(`${MEDICATION_PREFIX}/my/plans/schedule-preview`, payload, {
        params: { patient_id: patientId } as PatientContextParams,
      })
      .then((r) => r.data),

  /** Actual scheduling timezone, after the backend verifies edit access. */
  getMedicationEffectiveTimezone: (patientId: string) =>
    apiClient
      .get<{ timezone: string }>(`${MEDICATION_PREFIX}/my/plans/effective-timezone`, {
        params: { patient_id: patientId } as PatientContextParams,
      })
      .then((r) => r.data),

  /**
   * Create medication inventory (low-stock tracking).
   * POST /medication/my/inventory
   */
  createMedicationInventory: (
    patientId: string | undefined,
    payload: {
      patient_medication_id: string;
      initial_count: number;
      remaining_count: number;
      refill_threshold: number;
      refill_reminder_enabled?: boolean;
    },
    idempotencyKey?: string
  ) =>
    apiClient
      .post<MedicationInventoryResponse>(`${MEDICATION_PREFIX}/my/inventory`, payload, {
        params: { patient_id: patientId } as PatientContextParams,
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  /** Update one PatientMedication. PATCH /medication/my/:id */
  updatePatientMedication: (
    patientId: string | undefined,
    patientMedicationId: string,
    payload: UpdatePatientMedicationRequest,
    idempotencyKey?: string
  ) =>
    apiClient
      .patch<PatientMedicationResponse>(
        `${MEDICATION_PREFIX}/my/${patientMedicationId}`,
        payload,
        {
          params: { patient_id: patientId } as PatientContextParams,
          headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
        }
      )
      .then((r) => r.data),

  /** List medication plans. GET /medication/my/plans */
  listMedicationPlans: (patientId?: string) =>
    apiClient
      .get<MedicationPlanResponse[]>(`${MEDICATION_PREFIX}/my/plans`, {
        params: { patient_id: patientId } as PatientContextParams,
      })
      .then((r) => r.data),

  /** Update one MedicationPlan. PATCH /medication/my/plans/:id */
  updateMedicationPlan: (
    patientId: string | undefined,
    planId: string,
    payload: UpdateMedicationPlanRequest,
    idempotencyKey?: string
  ) =>
    apiClient
      .patch<MedicationPlanResponse>(
        `${MEDICATION_PREFIX}/my/plans/${planId}`,
        payload,
        {
          params: { patient_id: patientId } as PatientContextParams,
          headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
        }
      )
      .then((r) => r.data),

  /** Get one authorized PatientMedication. GET /medication/my/:id */
  getPatientMedication: (
    patientId: string | undefined,
    patientMedicationId: string,
  ) =>
    apiClient
      .get<PatientMedicationResponse>(
        `${MEDICATION_PREFIX}/my/${patientMedicationId}`,
        { params: { patient_id: patientId } as PatientContextParams },
      )
      .then((r) => r.data),

  /** Get medication inventory. GET /medication/my/inventory/:patientMedicationId */
  getMedicationInventory: (
    patientId: string | undefined,
    patientMedicationId: string,
  ) =>
    apiClient
      .get<MedicationInventoryResponse>(
        `${MEDICATION_PREFIX}/my/inventory/${patientMedicationId}`,
        { params: { patient_id: patientId } as PatientContextParams },
      )
      .then((r) => r.data),

  /** Update refill settings without overwriting stock. */
  updateMedicationInventorySettings: (
    patientId: string | undefined,
    patientMedicationId: string,
    payload: MedicationInventorySettingsRequest,
    idempotencyKey?: string,
  ) =>
    apiClient
      .patch<MedicationInventoryResponse>(
        `${MEDICATION_PREFIX}/my/inventory/${patientMedicationId}/settings`,
        payload,
        {
          params: { patient_id: patientId } as PatientContextParams,
          headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
        },
      )
      .then((r) => r.data),

  /** Apply one idempotent, traceable inventory event. */
  applyMedicationInventoryEvent: (
    patientId: string | undefined,
    patientMedicationId: string,
    payload: CreateMedicationInventoryEventRequest,
    idempotencyKey?: string,
  ) =>
    apiClient
      .post<ApplyMedicationInventoryEventResponse>(
        `${MEDICATION_PREFIX}/my/inventory/${patientMedicationId}/events`,
        payload,
        {
          params: { patient_id: patientId } as PatientContextParams,
          headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
        },
      )
      .then((r) => r.data),

  /** Recent inventory ledger, newest first. */
  listMedicationInventoryEvents: (
    patientId: string | undefined,
    patientMedicationId: string,
    limit = 20,
  ) =>
    apiClient
      .get<MedicationInventoryEventResponse[]>(
        `${MEDICATION_PREFIX}/my/inventory/${patientMedicationId}/events`,
        {
          params: {
            patient_id: patientId,
            limit,
          } as PatientContextParams & { limit: number },
        },
      )
      .then((r) => r.data),

  /** Delete one MedicationPlan and its future reminders. DELETE /medication/my/plans/:id */
  deleteMedicationPlan: (
    patientId: string | undefined,
    planId: string,
    idempotencyKey?: string
  ) =>
    apiClient
      .delete<{ deleted: boolean }>(`${MEDICATION_PREFIX}/my/plans/${planId}`, {
        params: { patient_id: patientId } as PatientContextParams,
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  /** Get patient injection history across all medications. GET /medication/my/injections */
  getPatientInjectionHistory: (patientId?: string) =>
    apiClient
      .get<PatientInjectionHistoryItem[]>(`${MEDICATION_PREFIX}/my/injections`, {
        params: { patient_id: patientId } as PatientContextParams,
      })
      .then((r) => r.data),

  /**
   * Adherence history and analytics for a specific medication
   */
  getMedicationAdherenceTimeline: (
    patientMedicationId: string,
    params?: { from?: string; to?: string; limit?: number; page?: number },
  ) =>
    apiClient
      .get<{
        items: Array<{
          adherence_id: string;
          patient_medication_id: string;
          expected_at: string;
          taken_at: string | null;
          recorded_at?: string | null;
          status: string;
          delay_minutes?: number | null;
          dose_amount?: string | null;
          dose_taken?: number | null;
          note?: string | null;
          appearance_icon?: string | null;
          appearance_color?: string | null;
          created_at: string;
        }>;
        meta: {
          page: number;
          limit: number;
          total: number;
          total_pages: number;
          has_next_page: boolean;
        };
      }>(`/medication-adherence/${encodeURIComponent(patientMedicationId)}/timeline`, {
        params,
      })
      .then((r) => r.data),

  getMedicationWeeklyReport: (patientMedicationId: string) =>
    apiClient
      .get<{
        week_start: string;
        week_end: string;
        total_doses: number;
        taken_doses: number;
        missed_doses: number;
        adherence_rate: number;
        days: Array<{
          date: string;
          day_of_week: string;
          status: "TAKEN" | "LATE" | "MISSED" | "SKIPPED" | "PENDING" | "NONE";
          total: number;
          taken: number;
        }>;
      }>(`/medication-adherence/${encodeURIComponent(patientMedicationId)}/weekly-report`)
      .then((r) => r.data),
};

export interface PatientInjectionHistoryItem {
  id: string;
  patient_id: string;
  patient_medication_id: string;
  medication_name?: string;
  occurrence_id?: string | null;
  intake_log_id?: string | null;
  injection_site: string;
  injected_at: string;
  created_at: string;
}
