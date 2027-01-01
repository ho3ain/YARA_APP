/**
 * Shared medication presentation resolution for the Today screen.
 *
 * Pending rows render through `ReminderTimelineItem`, completed/skipped
 * rows are rendered inline by `TodayScreen` — both must show the
 * user-recorded medication name and chosen appearance, never a generic
 * placeholder. The name lives on the patient medication (local record
 * and/or server hydration in `metadata`/`entity`/`patient_medication`),
 * so resolution checks every shape those payloads take, with the local
 * record winning (it is the user's latest edit, synced or not).
 */
import type { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import {
  getLocalMedicationManagement,
} from "../reminder/local/localMedicationManagement";
import {
  parseLocalOccurrenceId,
  type LocalMedicationReminderRecord,
} from "../reminder/local/localMedicationReminder.types";

export interface LocalMedicationPresentation {
  title?: string;
  icon?: string | null;
  color?: string | null;
}

export type LocalMedicationByKey = Map<string, LocalMedicationPresentation>;

function pickString(...candidates: unknown[]): string | undefined {
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return undefined;
}

/** Presentation (user-registered name + appearance) of one local record. */
export function localMedicationPresentationOfRecord(
  record: LocalMedicationReminderRecord,
): LocalMedicationPresentation {
  const management = getLocalMedicationManagement(record);
  return {
    title: pickString(
      record.medicationName,
      record.draft?.medication?.medicationName,
      record.submission?.patientMedication?.custom_name,
    ),
    icon:
      management.appearanceIcon ??
      record.submission?.patientMedication?.appearance_icon ??
      null,
    color:
      management.appearanceColor ??
      record.submission?.patientMedication?.appearance_color ??
      null,
  };
}

/** Index every local record by each id a server occurrence may carry. */
export function buildLocalMedicationPresentationMap(
  records: LocalMedicationReminderRecord[],
): LocalMedicationByKey {
  const map: LocalMedicationByKey = new Map();
  for (const record of records) {
    const presentation = localMedicationPresentationOfRecord(record);
    const keys = [
      record.localId,
      record.server?.planId,
      record.server?.patientMedicationId,
    ];
    for (const key of keys) {
      if (typeof key === "string" && key.length > 0 && !map.has(key)) {
        map.set(key, presentation);
      }
    }
  }
  return map;
}

/** Presentation of the local twin of a server occurrence, if one exists. */
export function localPresentationForOccurrence(
  item: ReminderOccurrence,
  byKey: LocalMedicationByKey | undefined,
): LocalMedicationPresentation | undefined {
  if (!byKey || byKey.size === 0) return undefined;
  const localOccurrence = parseLocalOccurrenceId(item.occurrence_id);
  if (localOccurrence?.localId) {
    const hit = byKey.get(localOccurrence.localId);
    if (hit) return hit;
  }
  const candidates: unknown[] = [
    item.reminder?.entity_id,
    item.reminder?.metadata?.patient_medication_id,
    item.reminder?.metadata?.medication_plan_id,
    item.reminder?.entity?.patient_medication_id,
    (item.reminder as { patient_medication_id?: unknown } | undefined)
      ?.patient_medication_id,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string") {
      const hit = byKey.get(candidate);
      if (hit) return hit;
    }
  }
  return undefined;
}

/**
 * Display title for any Today row (pending, completed or unresolved).
 * Server hydration supplies `metadata.medication_name` /
 * `entity.custom_name` / `patient_medication.custom_name`; the local
 * twin supplies the name when the server row has none yet.
 */
export function resolveOccurrenceTitle(
  item: ReminderOccurrence,
  local?: LocalMedicationPresentation,
): string {
  const title = pickString(
    item.reminder?.schedule_config?.metadata?.measurement_name,
    item.reminder?.schedule_config?.metadata?.activity_name,
    item.reminder?.schedule_config?.metadata?.symptom_name,
    item.reminder?.metadata?.measurement_name,
    item.reminder?.metadata?.activity_name,
    item.reminder?.metadata?.symptom_name,
    item.reminder?.schedule_config?.metadata?.displayName,
    item.reminder?.metadata?.displayName,
    local?.title,
    item.reminder?.entity?.custom_name,
    item.reminder?.entity?.patient_medication?.custom_name,
    item.reminder?.patient_medication?.custom_name,
    item.reminder?.metadata?.medication_name,
    item.reminder?.metadata?.custom_name,
    item.reminder?.entity?.medication?.name,
    item.reminder?.entity?.patient_medication?.medication?.name,
    item.reminder?.patient_medication?.medication?.name,
    item.reminder?.schedule_config?.metadata?.medication_name,
    item.reminder?.schedule_config?.metadata?.custom_name,
    item.reminder?.metadata?.title,
    item.reminder?.schedule_config?.metadata?.title,
    (item.reminder as { medication?: { name?: unknown } } | undefined)
      ?.medication?.name,
    (item.reminder as { medication_name?: unknown } | undefined)
      ?.medication_name,
    item.reminder?.custom_name,
    item.reminder?.title,
    item.reminder?.entity?.name,
    item.reminder?.entity?.medication?.generic_name,
    (item as { title?: unknown }).title,
  );
  if (title) return title;
  const entityType = item.reminder?.entity_type;
  if (entityType === "measurement_plan" || entityType === "measurement") {
    return "اندازه‌گیری سلامت";
  }
  if (entityType === "activity_plan" || entityType === "activity") {
    return "فعالیت ورزشی";
  }
  if (entityType === "symptom_plan" || entityType === "symptom") {
    return "بررسی علائم";
  }
  // T-08 (FEAT-002): a medication row whose name could not be resolved
  // from server hydration or the local record shows NO placeholder —
  // callers render an empty title instead of a generic label.
  return "";
}

/** Chosen appearance (icon/color) for a medication row, local twin first. */
export function resolveOccurrenceAppearance(
  item: ReminderOccurrence,
  local?: LocalMedicationPresentation,
): { icon: string | null; color: string | null } {
  return {
    icon:
      local?.icon ||
      (item.reminder?.metadata?.appearance_icon as string | undefined) ||
      item.reminder?.entity?.appearance_icon ||
      item.reminder?.patient_medication?.appearance_icon ||
      item.reminder?.entity?.patient_medication?.appearance_icon ||
      item.reminder?.schedule_config?.metadata?.appearance_icon ||
      null,
    color:
      local?.color ||
      (item.reminder?.metadata?.appearance_color as string | undefined) ||
      item.reminder?.entity?.appearance_color ||
      item.reminder?.patient_medication?.appearance_color ||
      item.reminder?.entity?.patient_medication?.appearance_color ||
      item.reminder?.schedule_config?.metadata?.appearance_color ||
      null,
  };
}

/** Dosage form used to pick the fallback glyph when no icon was chosen. */
export function resolveOccurrenceDosageForm(
  item: ReminderOccurrence,
): string | undefined {
  return (
    item.reminder?.entity?.medication?.dosage_form ||
    (item.reminder?.metadata?.dosage_form as string | undefined) ||
    item.reminder?.patient_medication?.medication?.dosage_form
  );
}
