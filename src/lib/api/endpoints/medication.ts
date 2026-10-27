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
  medication?: CatalogMedication | null;
  condition?: MedicalCondition | null;
  created_at: string;
  updated_at: string;
}

export interface CreateMedicationPlanRequest {
  client_id?: string;
  patient_medication_id: string;
  start_date?: string;
  end_date?: string;
  plan_type: string; // "ONCE_DAILY", "TWICE_DAILY", "AS_NEEDED", "INTERVAL", "MULTIPLE_TIMES", "SPECIFIC_DAYS", "CYCLIC", "DAILY"
  frequency_count?: number;
  frequency_unit?: string; // "HOUR", "DAY", "WEEK", "MONTH"
  specific_days?: string[];
  time_of_day?: string[]; // "HH:mm"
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
  cycle_on_days?: number | null;
  cycle_off_days?: number | null;
  condition?: string | null;
  quantity_per_dose?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type UpdatePatientMedicationRequest = Partial<
  Omit<CreatePatientMedicationRequest, "client_id">
>;

export type UpdateMedicationPlanRequest = Partial<
  Omit<CreateMedicationPlanRequest, "client_id">
>;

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
      .get<{ data: CatalogMedication[]; total: number }>(
        `${MEDICATION_PREFIX}/catalog`,
        { params: { q, limit } }
      )
      .then((r) => r.data),

  /**
   * Search Medical Conditions
   * GET /conditions
   */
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
    },
    idempotencyKey?: string
  ) =>
    apiClient
      .post<{ data: unknown }>(`${MEDICATION_PREFIX}/my/inventory`, payload, {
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
};
