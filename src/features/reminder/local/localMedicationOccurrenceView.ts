/**
 * Read-model adapter: durable local medication reminders -> the same
 * ReminderOccurrence shape Today and the notification reconciler already
 * consume for server occurrences. One timeline, one notification pipeline;
 * the only difference is the deterministic local identity and the honest
 * sync metadata carried on the item.
 */
import { generateLocalMedicationOccurrences } from "../engine/localMedicationOccurrences";
import type { ReminderOccurrence } from "@/src/lib/api/endpoints/reminder";
import {
  criticalReminderEnabledAt,
  getLocalMedicationManagement,
  medicationPlanManagementSignature,
  scheduleVersionsForRecord,
} from "./localMedicationManagement";
import {
  localOccurrenceId,
  type LocalMedicationReminderRecord,
} from "./localMedicationReminder.types";

function occurrenceForRecord(
  record: LocalMedicationReminderRecord,
  dueAt: Date,
  now: Date,
  quantityPerDose?: string,
): ReminderOccurrence {
  const management = getLocalMedicationManagement(record);
  const appearanceIcon =
    management.appearanceIcon ??
    record.submission.patientMedication?.appearance_icon ??
    null;
  const appearanceColor =
    management.appearanceColor ??
    record.submission.patientMedication?.appearance_color ??
    null;
  const medName =
    record.medicationName ||
    record.draft.medication?.medicationName ||
    record.submission.patientMedication?.custom_name ||
    "دارو";
  const customName =
    record.submission.patientMedication?.custom_name ??
    medName ??
    record.draft.medication?.medicationName;

  const key = dueAt.toISOString();
  const action = record.occurrenceActions[key];
  const status =
    action?.status === "completed"
      ? "COMPLETED"
      : action?.status === "skipped"
        ? "SKIPPED"
        : dueAt.getTime() <= now.getTime()
          ? "DUE"
          : "PENDING";
  return {
    occurrence_id: localOccurrenceId(record.localId, dueAt),
    reminder_id: `local-${record.localId}`,
    patient_id: record.subjectPatientId ?? record.submission.patientId ?? "",
    due_at: key,
    status,
    actioned_at: action?.actionedAt,
    override_time: action?.overrideTime,
    override_dose: action?.overrideDose,
    note: action?.note,
    reminder: {
      entity_type: "medication_plan",
      entity_id: record.server.planId ?? record.localId,
      schedule_config: {
        quantity_per_dose:
          quantityPerDose ?? record.submission.schedule.quantity_per_dose,
      },
      metadata: {
        local_reminder_id: record.localId,
        sync_state: record.syncState,
        patient_medication_id: record.server.patientMedicationId,
        medication_plan_id: record.server.planId ?? record.localId,
        medication_name: medName,
        custom_name: customName,
        appearance_icon: appearanceIcon,
        appearance_color: appearanceColor,
        dosage_form: record.draft.medication?.dosageForm ?? null,
        // Presentation is decided per occurrence: doses at/before a
        // critical-toggle boundary keep the presentation they were armed
        // with; only future doses pick up the new opt-in.
        critical_reminder_enabled: criticalReminderEnabledAt(record, dueAt),
      },
      entity: {
        patient_medication_id: record.server.patientMedicationId,
        custom_name: customName,
        appearance_icon: appearanceIcon,
        appearance_color: appearanceColor,
        medication: {
          name: medName,
          generic_name: record.genericName ?? undefined,
          dosage_form: record.draft.medication?.dosageForm ?? undefined,
        },
      },
    },
  };
}

interface LocalDueEntry {
  dueAt: Date;
  quantityPerDose?: string;
}

function dueEntriesForRecord(
  record: LocalMedicationReminderRecord,
  from: Date,
  to: Date,
  limit?: number,
): LocalDueEntry[] {
  const versions = scheduleVersionsForRecord(record);
  const entries: LocalDueEntry[] = [];
  for (let index = 0; index < versions.length; index++) {
    const version = versions[index];
    const next = versions[index + 1];
    const effectiveMs = version.effectiveFrom
      ? new Date(version.effectiveFrom).getTime()
      : Number.NEGATIVE_INFINITY;
    const nextEffectiveMs = next?.effectiveFrom
      ? new Date(next.effectiveFrom).getTime()
      : Number.POSITIVE_INFINITY;
    // An occurrence exactly on an edit boundary belongs to the previous
    // schedule. The new version therefore starts one millisecond later,
    // while the previous version's inclusive end retains that instant.
    const rangeFrom = new Date(
      Math.max(from.getTime(), Number.isFinite(effectiveMs) ? effectiveMs + 1 : from.getTime()),
    );
    const rangeTo = new Date(
      Math.min(to.getTime(), Number.isFinite(nextEffectiveMs) ? nextEffectiveMs : to.getTime()),
    );
    if (rangeFrom.getTime() > rangeTo.getTime()) continue;
    // Versions are chronological and each version's dates are sorted, so a
    // caller that only needs the first few doses can stop generation early
    // instead of materializing a whole horizon of occurrences.
    const remaining =
      limit === undefined ? undefined : limit - entries.length;
    if (remaining !== undefined && remaining <= 0) break;
    const dates = generateLocalMedicationOccurrences(
      version.schedule,
      record.timezone,
      rangeFrom,
      rangeTo,
      remaining === undefined ? undefined : { limit: remaining },
    );
    for (const dueAt of dates) {
      entries.push({
        dueAt,
        quantityPerDose: version.schedule.quantity_per_dose,
      });
    }
  }
  return entries.sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
}

/**
 * Occurrences for every active record that is not yet fully represented by
 * server occurrences. Once a record is synced and has a server plan, the
 * server read model owns its occurrences — emitting local twins here would
 * duplicate doses and notifications.
 */
export function buildLocalMedicationOccurrences(
  records: LocalMedicationReminderRecord[],
  from: Date,
  to: Date,
  now: Date = new Date(),
): ReminderOccurrence[] {
  const results: ReminderOccurrence[] = [];
  for (const record of records) {
    if (record.activeState !== "active") continue;
    if (record.syncState === "synced" && record.server.planId) continue;
    let dueEntries: LocalDueEntry[];
    try {
      dueEntries = dueEntriesForRecord(record, from, to);
    } catch {
      // A single malformed record must not blank Today for every other
      // reminder. It stays visible (and repairable) in Treatment/detail.
      continue;
    }
    for (const entry of dueEntries) {
      results.push(
        occurrenceForRecord(record, entry.dueAt, now, entry.quantityPerDose),
      );
    }
  }
  return results.sort((a, b) => a.due_at.localeCompare(b.due_at));
}

/**
 * Hide not-yet-regenerated server occurrences after a local future-
 * effective schedule edit. Past/actioned server rows remain authoritative;
 * only unactioned rows strictly after the edit boundary are stale.
 */
export function suppressStaleServerOccurrences(
  server: ReminderOccurrence[],
  records: LocalMedicationReminderRecord[],
): ReminderOccurrence[] {
  const boundaryByPlanId = new Map<string, number>();
  const cancelledPlanIds = new Set<string>();
  const cancelledPatientMedicationIds = new Set<string>();

  for (const record of records) {
    if (record.activeState === "cancelled") {
      if (record.server.planId) cancelledPlanIds.add(record.server.planId);
      if (record.server.patientMedicationId) {
        cancelledPatientMedicationIds.add(record.server.patientMedicationId);
      }
      continue;
    }
    if (record.activeState !== "active" || !record.server.planId) continue;
    const management = getLocalMedicationManagement(record);
    if (!management.scheduleEffectiveFrom) continue;
    if (
      management.syncedMedicationPlanSignature ===
      medicationPlanManagementSignature(record)
    ) {
      continue;
    }
    const boundary = Date.parse(management.scheduleEffectiveFrom);
    if (Number.isFinite(boundary)) {
      boundaryByPlanId.set(record.server.planId, boundary);
    }
  }

  if (
    boundaryByPlanId.size === 0 &&
    cancelledPlanIds.size === 0 &&
    cancelledPatientMedicationIds.size === 0
  ) {
    return server;
  }

  return server.filter((occurrence) => {
    const planId = occurrence.reminder?.entity_id;
    const patientMedId =
      occurrence.reminder?.entity?.patient_medication_id ??
      (occurrence.reminder?.metadata?.patient_medication_id as string | undefined);

    if (planId && cancelledPlanIds.has(planId)) return false;
    if (patientMedId && cancelledPatientMedicationIds.has(patientMedId)) return false;

    if (!planId) return true;
    const boundary = boundaryByPlanId.get(planId);
    if (boundary === undefined) return true;
    if (occurrence.status !== "PENDING" && occurrence.status !== "DUE") {
      return true;
    }
    return Date.parse(occurrence.due_at) <= boundary;
  });
}

/** The planned doses Today should show for one local calendar day. */
export function buildLocalMedicationOccurrencesForDay(
  records: LocalMedicationReminderRecord[],
  day: Date,
  now: Date = new Date(),
): ReminderOccurrence[] {
  const from = new Date(day);
  from.setHours(0, 0, 0, 0);
  const to = new Date(from.getTime() + 24 * 60 * 60 * 1000 - 1);
  return buildLocalMedicationOccurrences(records, from, to, now);
}

/** The next future planned dose across local records (Treatment summary). */
export function nextLocalOccurrence(
  record: LocalMedicationReminderRecord,
  now: Date = new Date(),
): Date | null {
  if (record.activeState !== "active") return null;
  try {
    const horizon = new Date(now.getTime() + 366 * 24 * 60 * 60 * 1000);
    const [first] = dueEntriesForRecord(record, now, horizon, 1);
    return first?.dueAt ?? null;
  } catch {
    return null;
  }
}
