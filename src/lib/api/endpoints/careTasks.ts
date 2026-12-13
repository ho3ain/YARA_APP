import { apiClient } from "../client";

/**
 * CareTask API — shared care tasks (backend `care-task` module).
 *
 * A care task is a shared to-do between a patient and their companions. It is
 * deliberately independent from medication reminders: completing a task never
 * marks a dose as taken. Every call is authorized server-side per
 * relationship (patient themself, or a companion holding the matching
 * granular permission + granted consent); the client only renders what the
 * server returns and maps denial codes to explanatory states.
 */

const CARE_TASKS_PREFIX = "/care-tasks";

export type CareTaskStatus =
  | "pending"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "expired";

export type CareTaskPriority = "low" | "normal" | "high" | "urgent";

export type CareTaskConfirmationStatus = "none" | "requested" | "confirmed";

export interface CareTask {
  id: string;
  patient_id: string;
  created_by_user_id: string;
  assigned_to_user_id: string;
  title: string;
  description: string | null;
  task_type: string;
  status: CareTaskStatus;
  priority: CareTaskPriority;
  due_at: string | null;
  completed_at: string | null;
  patient_confirmation_required: boolean;
  patient_confirmation_status: CareTaskConfirmationStatus;
  created_at: string;
  updated_at: string;
}

export interface CareTaskListResponse {
  items: CareTask[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateCareTaskBody {
  patient_id: string;
  title: string;
  description?: string;
  task_type?: string;
  priority?: CareTaskPriority;
  due_at?: string;
  patient_confirmation_required?: boolean;
  assigned_to_user_id?: string;
}

export interface ListCareTasksParams {
  patient_id?: string;
  assigned_to_user_id?: string;
  status?: CareTaskStatus;
  due_after?: string;
  due_before?: string;
  page?: number;
  limit?: number;
}

export const careTasksApi = {
  list: (params: ListCareTasksParams = {}) =>
    apiClient
      .get<CareTaskListResponse>(CARE_TASKS_PREFIX, { params })
      .then((r) => r.data),

  get: (id: string) =>
    apiClient.get<CareTask>(`${CARE_TASKS_PREFIX}/${id}`).then((r) => r.data),

  create: (body: CreateCareTaskBody, idempotencyKey?: string) =>
    apiClient
      .post<CareTask>(CARE_TASKS_PREFIX, body, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  update: (
    id: string,
    body: Partial<Pick<CareTask, "title" | "description" | "priority" | "due_at">>,
  ) =>
    // The frozen backend declares `@Put(':id')` (care-task.controller.ts:91);
    // PATCH is not in OpenAPI's `/care-tasks/{id}` method set. Use PUT so an
    // unused-but-public client method cannot diverge from the contract.
    apiClient.put<CareTask>(`${CARE_TASKS_PREFIX}/${id}`, body).then((r) => r.data),

  assign: (id: string, assignedToUserId: string) =>
    apiClient
      .post<CareTask>(`${CARE_TASKS_PREFIX}/${id}/assign`, {
        assigned_to_user_id: assignedToUserId,
      })
      .then((r) => r.data),

  complete: (id: string, idempotencyKey?: string) =>
    apiClient
      .post<CareTask>(`${CARE_TASKS_PREFIX}/${id}/complete`, {}, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  cancel: (id: string) =>
    apiClient.post<CareTask>(`${CARE_TASKS_PREFIX}/${id}/cancel`, {}).then((r) => r.data),

  confirm: (id: string) =>
    apiClient.post<CareTask>(`${CARE_TASKS_PREFIX}/${id}/confirm`, {}).then((r) => r.data),
};
