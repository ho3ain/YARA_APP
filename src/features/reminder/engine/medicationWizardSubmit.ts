/**
 * One submit orchestration for the medication wizard, shared by the online
 * Review action and the durable offline queue replay.
 *
 * The sequence is intentionally fixed: patient medication -> medication plan
 * (the backend creates the linked Reminder and occurrences) -> optional
 * inventory. There is never a second client-created reminder for a plan.
 */
import type { MedicationWizardDraft } from "../types/medicationWizard.types";
import {
  buildPatientMedicationPayload,
  buildSchedulePayload,
  scopedIdempotencyKey,
  type CreateMedicationInventoryPayload,
  type CreateMedicationPlanPayload,
  type CreatePatientMedicationPayload,
  type MedicationSchedulePreviewRequest,
} from "./medicationPlanMapper";

export type MedicationWizardInventorySubmission = Omit<
  CreateMedicationInventoryPayload,
  "patient_medication_id"
>;

export interface MedicationWizardSubmission {
  patientId?: string;
  /** Stable client identity for the MedicationPlan created from `schedule`. */
  planClientId?: string;
  patientMedication: CreatePatientMedicationPayload;
  schedule: MedicationSchedulePreviewRequest;
  inventory: MedicationWizardInventorySubmission | null;
}

export interface MedicationWizardClientIds {
  patientMedicationClientId?: string;
  planClientId?: string;
}

export interface MedicationWizardSubmissionResult {
  patientMedicationId: string;
  planId?: string;
  inventoryId?: string;
  patientMedicationUpdatedAt?: string;
  planUpdatedAt?: string;
}

export interface MedicationWizardApi {
  createPatientMedication: (
    patientId: string | undefined,
    payload: CreatePatientMedicationPayload,
    idempotencyKey: string,
  ) => Promise<{ patient_medication_id: string; updated_at?: string }>;
  createMedicationPlan: (
    patientId: string | undefined,
    payload: CreateMedicationPlanPayload,
    idempotencyKey: string,
  ) => Promise<unknown>;
  createMedicationInventory: (
    patientId: string | undefined,
    payload: CreateMedicationInventoryPayload,
    idempotencyKey: string,
  ) => Promise<unknown>;
}

/**
 * Serializable submission snapshot. This is what the offline queue stores:
 * exactly the payloads to replay, with no screen or navigation state.
 */
export function buildMedicationWizardSubmission(
  draft: MedicationWizardDraft,
  clientIds: MedicationWizardClientIds = {},
): MedicationWizardSubmission | null {
  const basePatientMedication = buildPatientMedicationPayload(draft);
  const schedule = buildSchedulePayload(draft);
  if (!basePatientMedication || !schedule) return null;
  const patientMedication = clientIds.patientMedicationClientId
    ? {
        ...basePatientMedication,
        client_id: clientIds.patientMedicationClientId,
      }
    : basePatientMedication;

  return {
    patientId: draft.recipient?.patientId,
    planClientId: clientIds.planClientId,
    patientMedication,
    schedule,
    inventory: draft.inventory.enabled
      ? {
          initial_count: draft.inventory.currentQuantity,
          remaining_count: draft.inventory.currentQuantity,
          refill_threshold: draft.inventory.lowStockThreshold,
          refill_reminder_enabled: true,
        }
      : null,
  };
}

/**
 * Execute (or replay) one logical submission.
 *
 * `attemptKey` must remain stable while the submission payload is unchanged.
 * Each endpoint receives its own scoped key, so a retry after a partial
 * failure can replay the completed steps instead of duplicating them.
 */
function recordField(value: unknown, field: string): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  const direct = record[field];
  if (typeof direct === "string" && direct) return direct;
  const data = record.data;
  if (data && typeof data === "object") {
    const nested = (data as Record<string, unknown>)[field];
    if (typeof nested === "string" && nested) return nested;
  }
  return undefined;
}

export async function submitMedicationWizardSubmission(
  api: MedicationWizardApi,
  submission: MedicationWizardSubmission,
  attemptKey: string,
): Promise<MedicationWizardSubmissionResult> {
  const patientMedication = await api.createPatientMedication(
    submission.patientId,
    submission.patientMedication,
    scopedIdempotencyKey(attemptKey, "patient-medication"),
  );

  const plan = await api.createMedicationPlan(
    submission.patientId,
    {
      ...submission.schedule,
      client_id: submission.planClientId,
      patient_medication_id: patientMedication.patient_medication_id,
    },
    scopedIdempotencyKey(attemptKey, "plan"),
  );

  let inventory: unknown;
  if (submission.inventory) {
    inventory = await api.createMedicationInventory(
      submission.patientId,
      {
        ...submission.inventory,
        patient_medication_id: patientMedication.patient_medication_id,
      },
      scopedIdempotencyKey(attemptKey, "inventory"),
    );
  }

  return {
    patientMedicationId: patientMedication.patient_medication_id,
    planId: recordField(plan, "plan_id"),
    inventoryId: recordField(inventory, "inventory_id"),
    patientMedicationUpdatedAt: patientMedication.updated_at,
    planUpdatedAt: recordField(plan, "updated_at"),
  };
}
