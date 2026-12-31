import { apiClient } from "../client";

const REMINDER_PREFIX = "/reminders";

export interface ReminderOccurrence {
  occurrence_id: string;
  reminder_id: string;
  patient_id: string;
  due_at: string;
  status: "DUE" | "PENDING" | "PROCESSING" | "COMPLETED" | "SKIPPED" | "MISSED" | "CANCELLED";
  override_time?: string | null;
  /** When the patient recorded the dose — set by the server on completion. */
  actioned_at?: string | null;
  override_dose?: string | null;
  note?: string | null;
  /** Reason the patient recorded alongside a complete/skip action (detail sheet). */
  action_reason?: string | null;
  reminder?: any;
}

export interface ReminderPerformance {
  date: string;
  total: number;
  completed: number;
  skipped: number;
  missed: number;
  pending: number;
  completionRate: number;
}

export interface ReminderStreak {
  currentStreak: number;
  longestStreak: number;
}

export const reminderApi = {
  getToday: (patientId?: string, date?: string) =>
    apiClient
      .get<ReminderOccurrence[]>(`${REMINDER_PREFIX}/today`, {
        params: { patient_id: patientId, date },
      })
      .then((r) => r.data),

  /**
   * GET /reminders/history?from&to — the backend GENERATES the occurrences for
   * the requested range and returns every status in it, so a now→+7d window is
   * the contract-backed feed the local notification scheduler reconciles
   * against (today alone would leave tomorrow's reminders unscheduled until
   * tomorrow). The endpoint name is the backend's ("history"); the range it
   * returns is not past-only.
   */
  getOccurrenceRange: (fromIso: string, toIso: string, patientId?: string) =>
    apiClient
      .get<ReminderOccurrence[]>(`${REMINDER_PREFIX}/history`, {
        params: { patient_id: patientId, from: fromIso, to: toIso },
      })
      .then((r) => r.data),

  getPerformance: (patientId?: string, from?: string, to?: string) =>
    apiClient
      .get<ReminderPerformance[]>(`${REMINDER_PREFIX}/performance`, {
        params: { patient_id: patientId, from, to },
      })
      .then((r) => r.data),

  getStreak: (patientId?: string) =>
    apiClient
      .get<ReminderStreak>(`${REMINDER_PREFIX}/streak`, {
        params: { patient_id: patientId },
      })
      .then((r) => r.data),

  completeOccurrence: (id: string, reason?: string, idempotencyKey?: string) =>
    apiClient
      .post<ReminderOccurrence>(`${REMINDER_PREFIX}/occurrences/${id}/complete`, { reason }, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  skipOccurrence: (id: string, reason?: string, idempotencyKey?: string) =>
    apiClient
      .post<ReminderOccurrence>(`${REMINDER_PREFIX}/occurrences/${id}/skip`, { reason }, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  undoOccurrence: (id: string, idempotencyKey?: string) =>
    apiClient
      .post<ReminderOccurrence>(`${REMINDER_PREFIX}/occurrences/${id}/undo`, {}, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  updateOccurrence: (
    id: string,
    payload: { override_time?: string; override_dose?: string; note?: string },
    idempotencyKey?: string
  ) =>
    apiClient
      .patch<ReminderOccurrence>(`${REMINDER_PREFIX}/occurrences/${id}`, payload, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),

  createReminder: (payload: any, idempotencyKey?: string) =>
    apiClient
      .post(`${REMINDER_PREFIX}`, payload, {
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      })
      .then((r) => r.data),
};
