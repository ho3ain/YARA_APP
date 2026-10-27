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
  localOccurrenceId,
  type LocalMedicationReminderRecord,
} from "./localMedicationReminder.types";

function occurrenceForRecord(
  record: LocalMedicationReminderRecord,
  dueAt: Date,
  now: Date,
): ReminderOccurrence {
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
        quantity_per_dose: record.submission.schedule.quantity_per_dose,
      },
      metadata: {
        local_reminder_id: record.localId,
        sync_state: record.syncState,
        patient_medication_id: record.server.patientMedicationId,
      },
      entity: {
        patient_medication_id: record.server.patientMedicationId,
        custom_name: record.draft.medication?.isCustom
          ? record.medicationName
          : undefined,
        medication: {
          name: record.medicationName,
          generic_name: record.genericName ?? undefined,
        },
      },
    },
  };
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
    let dueTimes: Date[];
    try {
      dueTimes = generateLocalMedicationOccurrences(
        record.submission.schedule,
        record.timezone,
        from,
        to,
      );
    } catch {
      // A single malformed record must not blank Today for every other
      // reminder. It stays visible (and repairable) in Treatment/detail.
      continue;
    }
    for (const dueAt of dueTimes) {
      results.push(occurrenceForRecord(record, dueAt, now));
    }
  }
  return results.sort((a, b) => a.due_at.localeCompare(b.due_at));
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
    const [first] = generateLocalMedicationOccurrences(
      record.submission.schedule,
      record.timezone,
      now,
      horizon,
      { limit: 1 },
    );
    return first ?? null;
  } catch {
    return null;
  }
}
