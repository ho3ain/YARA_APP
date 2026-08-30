/**
 * Medication wizard → backend DTO mapper (single source of truth for the
 * FE→BE contract).
 *
 * This module only TRANSLATES the user's selection. It never computes
 * occurrences, next-dose times, or any schedule math — the backend's
 * canonical reminder engine does that (and the review preview comes from
 * `POST /medication/my/plans/schedule-preview`, not from any FE calendar).
 */
import {
  MedicationWizardDraft,
  WizardConditionState,
} from "../types/medicationWizard.types";

/** plan_type values exactly as the backend MedicationPlanType enum. */
export type MedicationPlanTypeValue =
  | "once_daily"
  | "twice_daily"
  | "as_needed"
  | "interval"
  | "multiple_times_daily"
  | "specific_days"
  | "cyclic";

export type MedicationIntervalUnitValue = "hour" | "day" | "month";

/** Payload for POST /medication/my/plans/schedule-preview. */
export interface MedicationSchedulePreviewRequest {
  plan_type: MedicationPlanTypeValue;
  start_date?: string;
  time_of_day?: string[];
  quantity_per_dose?: string;
  frequency_count?: number;
  frequency_unit?: MedicationIntervalUnitValue;
  specific_days?: string[];
  cycle_on_days?: number;
  cycle_off_days?: number;
}

/** Payload for POST /medication/my/plans. */
export interface CreateMedicationPlanPayload
  extends MedicationSchedulePreviewRequest {
  patient_medication_id: string;
}

/** One preview dose as returned by the backend preview endpoint. */
export interface PreviewDose {
  sequence: number;
  due_at: string; // ISO instant (UTC)
  local_at: string;
  local_time: string; // HH:mm:ss in patient timezone
  local_date: string; // YYYY-MM-DD in patient timezone
  weekday: string;
  timezone: string;
  dose: string | null;
}

export interface SchedulePreviewResponse {
  timezone: string;
  doses: PreviewDose[];
}

/** payload for POST /medication/my (CreatePatientMedicationDto). */
export interface CreatePatientMedicationPayload {
  medication_id?: string;
  custom_name?: string;
  is_active: boolean;
  condition_state: WizardConditionState;
  condition_id?: string;
  condition_custom?: string;
}

/** payload for POST /medication/my/inventory (CreateMedicationInventoryDto). */
export interface CreateMedicationInventoryPayload {
  patient_medication_id: string;
  initial_count: number;
  remaining_count: number;
  refill_threshold: number;
}

/**
 * Build the shared schedule portion of the plan/preview payload from the
 * wizard draft. Returns null when the draft is not yet a schedulable
 * selection (the caller must not submit).
 */
export function buildSchedulePayload(
  draft: MedicationWizardDraft,
): MedicationSchedulePreviewRequest | null {
  const mode = draft.frequencyMode;
  if (!mode) return null;

  if (mode === "asNeeded") {
    // PRN: no scheduled reminders; dose only.
    return {
      plan_type: "as_needed",
      ...(doseString(draft) ? { quantity_per_dose: doseString(draft)! } : {}),
    };
  }

  const base: MedicationSchedulePreviewRequest = {
    plan_type: "once_daily",
    start_date: draft.startDate ?? undefined,
    ...(draft.times.length ? { time_of_day: [...draft.times] } : {}),
    ...(doseString(draft) ? { quantity_per_dose: doseString(draft)! } : {}),
  };

  if (mode === "onceDaily") {
    base.plan_type = "once_daily";
    return base;
  }

  if (mode === "twiceDaily") {
    base.plan_type = "twice_daily";
    return base;
  }

  if (mode === "advanced") {
    switch (draft.advancedKind) {
      case "interval": {
        if (!draft.interval) return null;
        base.plan_type = "interval";
        base.frequency_count = draft.interval.value;
        base.frequency_unit = draft.interval.unit;
        return base;
      }
      case "multipleTimes": {
        if (!draft.multipleTimes) return null;
        base.plan_type = "multiple_times_daily";
        return base;
      }
      case "specificDays": {
        if (!draft.specificDays || draft.specificDays.days.length === 0) {
          return null;
        }
        base.plan_type = "specific_days";
        base.specific_days = [...draft.specificDays.days].sort();
        return base;
      }
      case "cyclic": {
        if (!draft.cyclic) return null;
        base.plan_type = "cyclic";
        base.cycle_on_days = draft.cyclic.onDays;
        base.cycle_off_days = draft.cyclic.offDays;
        return base;
      }
      default:
        return null;
    }
  }

  return null;
}

/**
 * "N unit" dose string for quantity_per_dose (backend validates the shape).
 */
export function doseString(draft: MedicationWizardDraft): string | null {
  const qty = draft.medication?.doseQuantity;
  if (qty === undefined || qty === null || qty <= 0) return null;
  const unit = draft.medication?.unitLabel?.trim();
  return unit ? `${qty} ${unit}` : `${qty}`;
}

/**
 * The patient-medication payload for this draft (created at submit time,
 * after the condition step, so the S6 condition is included).
 */
export function buildPatientMedicationPayload(
  draft: MedicationWizardDraft,
): CreatePatientMedicationPayload | null {
  const med = draft.medication;
  if (!med) return null;
  return {
    medication_id: med.isCustom ? undefined : med.medicationId,
    custom_name: med.isCustom ? med.medicationName.trim() : undefined,
    is_active: true,
    condition_state: draft.condition.state,
    condition_id:
      draft.condition.state === "CATALOG" ? draft.condition.conditionId : undefined,
    condition_custom:
      draft.condition.state === "OTHER"
        ? draft.condition.conditionCustom?.trim()
        : undefined,
  };
}

/** Inventory payload (only when the user enabled tracking). */
export function buildInventoryPayload(
  draft: MedicationWizardDraft,
  patientMedicationId: string,
): CreateMedicationInventoryPayload | null {
  if (!draft.inventory.enabled) return null;
  return {
    patient_medication_id: patientMedicationId,
    initial_count: draft.inventory.currentQuantity,
    remaining_count: draft.inventory.currentQuantity,
    refill_threshold: draft.inventory.lowStockThreshold,
  };
}

/**
 * Random idempotency key for a wizard submit (double-tap / retry safe).
 * The same key is reused for all three mutations of ONE submit attempt so
 * a retry after a partial failure replays instead of duplicating.
 */
export function newIdempotencyKey(): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `med-wizard-${rand}`;
}
