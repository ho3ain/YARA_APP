import { apiClient } from "../client";

const SYMPTOM_PREFIX = "/symptoms";
const SYMPTOM_LOG_PREFIX = "/symptom-logs";

export interface Symptom {
  id: string;
  name: string;
  medical_code?: string;
  description?: string;
  is_custom: boolean;
  category?: {
    id: string;
    name: string;
  };
}

export interface CreateSymptomPlanDto {
  patient_id?: string;
  profile_id?: string;
  frequency_type: "DAILY" | "EVERY_X_DAYS" | "WEEKLY_DAYS" | "AS_NEEDED";
  frequency_config?: Record<string, unknown>;
  default_baseline?: number;
  cycle_on_days?: number;
  cycle_off_days?: number;
  start_date: string;
  end_date?: string;
  /**
   * B-FIX — the backend's `CreateSymptomPlanDto.symptoms` is
   * `SymptomPlanItemInput[]` (`{ symptom_id, severity? }`), NOT bare uuid
   * strings. Sending strings was a guaranteed 400 on every symptom plan.
   */
  symptoms: SymptomPlanItemInput[];
}

export interface SymptomPlanItemInput {
  symptom_id: string;
  severity?: number;
}

export interface SymptomLogItemInput {
  symptom_id: string;
  severity: number;
}

export interface CreateSymptomLogDto {
  plan_id: string;
  profile_id?: string;
  /** Sent by the symptom entry screen to disambiguate the care recipient. */
  patient_id?: string;
  mood_score?: number;
  note?: string;
  items: SymptomLogItemInput[];
}

export const symptomApi = {
  catalog: () =>
    apiClient
      .get<Symptom[]>(`${SYMPTOM_PREFIX}/catalog`)
      .then((r) => r.data),

  searchCatalog: (q: string) =>
    apiClient
      .get<Symptom[]>(`${SYMPTOM_PREFIX}/catalog/search`, { params: { q } })
      .then((r) => r.data),

  createPlan: (payload: CreateSymptomPlanDto, idempotencyKey?: string) =>
    apiClient
      .post(`${SYMPTOM_PREFIX}/plans`, payload, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  logSymptom: (payload: CreateSymptomLogDto, idempotencyKey?: string) =>
    apiClient
      .post(`${SYMPTOM_LOG_PREFIX}`, payload, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),
};
