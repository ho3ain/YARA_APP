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
  medication_id?: string;
  custom_name?: string;
  is_active?: boolean;
  condition_state?: MedicationConditionState;
  condition_id?: string;
  condition_custom?: string;
}

export interface PatientMedicationResponse {
  patient_medication_id: string;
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
  patient_medication_id: string;
  plan_type: string;
  // ... other fields
}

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
      .get<{ data: PatientMedicationResponse[] }>(`${MEDICATION_PREFIX}/my`, {
        params: { patientId },
      })
      .then((r) => r.data.data),

  /**
   * Create Patient Medication
   * POST /medication/my
   */
  createPatientMedication: (
    patientId: string | undefined,
    payload: CreatePatientMedicationRequest,
    idempotencyKey?: string
  ) =>
    apiClient
      .post<{ data: PatientMedicationResponse }>(
        `${MEDICATION_PREFIX}/my`,
        payload,
        {
          params: { patientId },
          headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
        }
      )
      .then((r) => r.data.data),

  /**
   * Create Medication Plan
   * POST /medication/my/plans
   */
  createMedicationPlan: (
    patientId: string | undefined,
    payload: CreateMedicationPlanRequest,
    idempotencyKey?: string
  ) =>
    apiClient
      .post<{ data: MedicationPlanResponse }>(
        `${MEDICATION_PREFIX}/my/plans`,
        payload,
        {
          params: { patientId },
          headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
        }
      )
      .then((r) => r.data.data),
};
