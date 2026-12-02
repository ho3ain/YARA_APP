import { apiClient } from "../client";

const MEASUREMENT_PREFIX = "/measurement";

export interface MeasurementDefinition {
  id: string;
  display_name: string;
  description?: string | null;
  category?: string;
  slug?: string;
  search_keywords?: string[] | null;
  value_type: "single" | "compound";
  default_unit_code: string;
  allowed_unit_codes: string[];
  supports_goal: boolean;
  supports_reminder: boolean;
}

export interface CreateMeasurementPlanDto {
  patient_id?: string;
  measurement_definition_id?: string;
  custom_name?: string;
  frequency_type: string;
  every_x_days?: number;
  week_days?: number[];
  times_of_day?: string[];
  selected_unit_code: string;
  target_config?: Record<string, unknown>;
  reminder_enabled?: boolean;
  /** First local calendar day (`YYYY-MM-DD`) that may generate reminders. */
  start_date?: string;
}

export interface RecordComponentDto {
  component_key: string;
  value: number;
}

export interface CreateMeasurementRecordDto {
  patient_id?: string;
  measurement_definition_id: string;
  measurement_plan_id?: string;
  source: string;
  entered_unit_code: string;
  note?: string;
  components: RecordComponentDto[];
}

export const measurementApi = {
  catalog: () =>
    apiClient
      .get<MeasurementDefinition[]>(`${MEASUREMENT_PREFIX}/catalog`)
      .then((r) => r.data),

  searchCatalog: (q: string) =>
    apiClient
      .get<MeasurementDefinition[]>(`${MEASUREMENT_PREFIX}/catalog/search`, {
        params: { q },
      })
      .then((r) => r.data),

  createPlan: (patientId: string | undefined, payload: CreateMeasurementPlanDto, idempotencyKey?: string) =>
    apiClient
      .post(`${MEASUREMENT_PREFIX}/plans`, { ...payload, patient_id: patientId ?? payload.patient_id }, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  listPlans: (patientId?: string) =>
    apiClient
      .get<any[]>(`${MEASUREMENT_PREFIX}/plans`, {
        params: { patient_id: patientId },
      })
      .then((r) => r.data)
      .catch(() => []),

  createRecord: (patientId: string | undefined, payload: CreateMeasurementRecordDto, idempotencyKey?: string) =>
    apiClient
      .post(`${MEASUREMENT_PREFIX}/records`, payload, {
        params: { patient_id: patientId },
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),
};
