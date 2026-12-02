import { apiClient } from "../client";

const ACTIVITY_PREFIX = "/activities";

export interface ActivityTemplate {
  id: string;
  key: string;
  name: string;
  category: string;
  metric_type: "completion" | "duration" | "count" | "volume" | "distance" | "steps" | "numeric" | "quantity";
  default_unit: string | null;
  is_system: boolean;
}

export interface CreateActivityPlanDto {
  patient_id?: string;
  profile_id?: string;
  template_id?: string;
  custom_name?: string;
  frequency_type: "daily" | "every_x_days" | "specific_weekdays" | "as_needed";
  frequency_config?: Record<string, unknown>;
  /** First local calendar day (`YYYY-MM-DD`) that may generate reminders. */
  start_date?: string;
}

export interface LogActivityDto {
  activity_plan_id: string;
  patient_id?: string;
  profile_id?: string;
  reminder_occurrence_id?: string;
  value?: number;
  unit?: string;
  status?: string;
}

export const activityApi = {
  templates: (q?: string) =>
    apiClient
      .get<ActivityTemplate[]>(`${ACTIVITY_PREFIX}/catalog`, { params: { q } })
      .then((r) => r.data),

  createPlan: (payload: CreateActivityPlanDto, idempotencyKey?: string) =>
    apiClient
      .post(`${ACTIVITY_PREFIX}/plans`, payload, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  listPlans: (patientId?: string) =>
    apiClient
      .get<any[]>(`${ACTIVITY_PREFIX}/plans`, {
        params: { patient_id: patientId },
      })
      .then((r) => r.data)
      .catch(() => []),

  logActivity: (payload: LogActivityDto, idempotencyKey?: string) =>
    apiClient
      .post(`${ACTIVITY_PREFIX}/logs`, payload, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),
};
