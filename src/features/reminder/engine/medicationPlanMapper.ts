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
import {
  requiredTimeCount,
  weekendOverrideSupported,
} from "./medicationWizardValidation";

/** plan_type values exactly as the backend MedicationPlanType enum. */
export type MedicationPlanTypeValue =
  | "once_daily"
  | "twice_daily"
  | "as_needed"
  | "interval"
  | "multiple_times_daily"
  | "specific_days"
  | "cyclic";

export type MedicationIntervalUnitValue = "minute" | "hour" | "day" | "month";

/** Payload for POST /medication/my/plans/schedule-preview. */
export interface MedicationSchedulePreviewRequest {
  plan_type: MedicationPlanTypeValue;
  start_date?: string;
  /** Inclusive local end date; null explicitly clears a bounded plan. */
  end_date?: string | null;
  time_of_day?: string[];
  /** Explicitly configured weekend ISO weekdays; null clears the override. */
  weekend_days?: string[] | null;
  /** Explicit weekend replacement times; null clears the override. */
  weekend_time_of_day?: string[] | null;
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
  /** Stable offline-first client identity; server replays resolve to one plan. */
  client_id?: string;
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
  /** Stable offline-first client identity; server replays resolve to one row. */
  client_id?: string;
  medication_id?: string;
  custom_name?: string;
  is_active: boolean;
  condition_state: WizardConditionState;
  condition_id?: string;
  condition_custom?: string;
  /** Patient-entered intake advice owned by the PatientMedication. */
  intake_advice?: string | null;
  /** Null means use the medication form/default palette. */
  appearance_icon?: string | null;
  appearance_color?: string | null;
  /** Per-medication high-importance reminder opt-in. */
  critical_reminder_enabled?: boolean;
}

/** payload for POST /medication/my/inventory (CreateMedicationInventoryDto). */
export interface CreateMedicationInventoryPayload {
  patient_medication_id: string;
  initial_count: number;
  remaining_count: number;
  refill_threshold: number;
  refill_reminder_enabled?: boolean;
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
    // PRN: no scheduled reminders. An unbounded PRN keeps the historical
    // contract (no start date — the backend defaults it in the patient's
    // timezone). Only when the user explicitly bounds the plan with an end
    // date do the selected validity dates cross the wire; the backend
    // clears any inherited weekend override when a plan becomes as-needed.
    return {
      plan_type: "as_needed",
      ...(draft.endDate && draft.startDate
        ? { start_date: draft.startDate }
        : {}),
      // Explicit null is meaningful on update: it clears a previously
      // bounded plan instead of letting the old end date survive the edit.
      end_date: draft.endDate ?? null,
      ...(doseString(draft) ? { quantity_per_dose: doseString(draft)! } : {}),
    };
  }

  // Only slots belonging to the selected pattern cross the wire, in
  // deterministic chronological order. The store already trims on every
  // pattern change; this is the mapper-level guarantee for any draft shape.
  const patternTimes = [...draft.times]
    .slice(0, requiredTimeCount(draft))
    .sort();
  const weekendEnabled =
    draft.weekendOverride?.enabled === true && weekendOverrideSupported(draft);
  const weekendTimes = weekendEnabled
    ? [...(draft.weekendTimes ?? [])]
        .slice(0, draft.weekendOverride?.timesCount ?? 0)
        .sort()
    : [];
  const base: MedicationSchedulePreviewRequest = {
    plan_type: "once_daily",
    start_date: draft.startDate ?? undefined,
    // This payload is a full schedule replacement on update, so null is
    // meaningful: it clears a previously bounded/weekend schedule instead of
    // letting stale fields survive an edit.
    end_date: draft.endDate ?? null,
    weekend_days: weekendEnabled
      ? [...(draft.weekendOverride?.days ?? [])].sort()
      : null,
    weekend_time_of_day: weekendEnabled ? weekendTimes : null,
    ...(patternTimes.length ? { time_of_day: patternTimes } : {}),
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
        const isHalfHour = draft.interval.unit === "hour" && draft.interval.value === 0.5;
        base.frequency_count = isHalfHour ? 30 : draft.interval.value;
        base.frequency_unit = isHalfHour ? "minute" : draft.interval.unit;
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
        if (
          !draft.cyclic ||
          draft.cyclic.onDays === undefined ||
          draft.cyclic.offDays === undefined
        ) {
          return null;
        }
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
  // Fractional doses are first-class (0.5 tablet, 2.5 ml). Precision
  // normalization only removes binary floating-point noise from steppers.
  const formatted = Number.isInteger(qty)
    ? String(qty)
    : String(Number(qty.toPrecision(12)));
  const unit = draft.medication?.unitLabel?.trim();
  return unit ? `${formatted} ${unit}` : formatted;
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
    refill_reminder_enabled: true,
  };
}

/**
 * Random idempotency key for ONE logical wizard submission. The caller
 * keeps this attempt key stable across retries of the same payload and
 * derives one scoped key per endpoint with {@link scopedIdempotencyKey}.
 */
export function newIdempotencyKey(): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `med-wizard-${rand}`;
}

/**
 * Scope an attempt key to one mutation. The backend idempotency table's
 * primary key is the key alone, so reusing one literal key across the
 * patient-medication, plan and inventory endpoints would make each success
 * overwrite the previous endpoint's cached response. Distinct scoped keys
 * keep every step independently replayable while sharing one attempt root.
 */
export function scopedIdempotencyKey(
  attemptKey: string,
  operation: "patient-medication" | "plan" | "inventory",
): string {
  return `${attemptKey}-${operation}`;
}
