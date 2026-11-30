/**
 * Local-notification reconciliation for medication reminders that exist on
 * this device before (or independently of) server synchronization.
 *
 * It reuses the existing notification pipeline and its 60-request OS budget;
 * there is no second scheduler. The local-only pass prunes only
 * deterministic local occurrence identifiers, so cancelling/editing a
 * local reminder can never sweep away server-backed notifications that an
 * offline device simply cannot list right now.
 */
import {
  getLocalNotificationAvailability,
  reconcileLocalNotifications,
} from "@/src/app/offline/localNotifications";

import { buildLocalMedicationOccurrences } from "./localMedicationOccurrenceView";
import { useLocalMedicationReminderStore } from "./localMedicationReminderStore";
import type {
  LocalMedicationReminderRecord,
  LocalNotificationState,
} from "./localMedicationReminder.types";

export const LOCAL_NOTIFICATION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

async function setNotificationState(
  localIds: string[],
  state: LocalNotificationState,
): Promise<void> {
  const store = useLocalMedicationReminderStore.getState();
  for (const localId of localIds) {
    const current = store.records.find((record) => record.localId === localId);
    if (!current || current.notificationState === state) continue;
    await store.updateRecord(localId, (record) => ({
      ...record,
      notificationState: state,
      notificationUpdatedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  }
}

/**
 * Reconcile the next seven days of local occurrences against the OS
 * schedule and persist the honest outcome per record. This never promises
 * delivery — OS battery/alarm policy remains outside the app's control —
 * it only records whether a request was actually handed to the OS.
 */
export async function reconcileLocalMedicationNotifications(
  records: LocalMedicationReminderRecord[],
  now: Date = new Date(),
): Promise<void> {
  const involved = records.filter(
    (record) =>
      record.activeState === "active" &&
      !(record.syncState === "synced" && record.server.planId),
  );
  const involvedIds = involved.map((record) => record.localId);

  const availability = await getLocalNotificationAvailability();
  if (availability !== "available") {
    await setNotificationState(involvedIds, availability);
    return;
  }

  const occurrences = buildLocalMedicationOccurrences(
    records,
    now,
    new Date(now.getTime() + LOCAL_NOTIFICATION_WINDOW_MS),
    now,
  );
  let armedOccurrenceIds: string[] = [];
  try {
    const cancelledPlanIds = records
      .filter((record) => record.activeState === "cancelled" && record.server.planId)
      .map((record) => record.server.planId)
      .filter((id): id is string => typeof id === "string" && id.length > 0);

    const result = await reconcileLocalNotifications(occurrences, {
      pruneUnlisted: true,
      pruneOnlyLocalOccurrences: true,
      // A local edit of an already-synced plan replaces that plan's armed
      // server notifications (recognisable by the plan id in their data
      // payload) instead of leaving the old schedule/presentation armed
      // alongside the new local one.
      prunePlanIds: Array.from(
        new Set([
          ...involved
            .map((record) => record.server.planId)
            .filter(
              (id): id is string => typeof id === "string" && id.length > 0,
            ),
          ...cancelledPlanIds,
        ]),
      ),
    });
    armedOccurrenceIds = result.armedOccurrenceIds;
  } catch {
    await setNotificationState(involvedIds, "failed");
    return;
  }

  const armed = new Set(armedOccurrenceIds);
  const scheduledRecordIds = new Set(
    occurrences
      .filter((occurrence) => armed.has(occurrence.occurrence_id))
      .map(
        (occurrence) =>
          occurrence.reminder?.metadata?.local_reminder_id as string | undefined,
      )
      .filter((id): id is string => typeof id === "string"),
  );
  await setNotificationState(
    involvedIds.filter((id) => scheduledRecordIds.has(id)),
    "scheduled",
  );
}

/** Stable signature of everything that can change the OS schedule. */
export function localNotificationSignature(
  records: LocalMedicationReminderRecord[],
): string {
  return JSON.stringify(
    records.map((record) => ({
      id: record.localId,
      // A recipient transfer leaves the dose instant and local occurrence id
      // unchanged, but its device payload still has to be re-reconciled.
      patientId: record.subjectPatientId ?? record.submission.patientId ?? null,
      active: record.activeState,
      sync: record.syncState,
      plan: record.server.planId ?? null,
      schedule: record.submission.schedule,
      // Future-effective edits keep prior schedule versions and a
      // critical-presentation boundary; both change what must be armed
      // even when the current schedule payload itself is untouched.
      scheduleHistory: record.management?.scheduleHistory ?? null,
      scheduleEffectiveFrom: record.management?.scheduleEffectiveFrom ?? null,
      critical: record.management?.criticalReminderEnabled ?? false,
      previousCritical:
        record.management?.previousCriticalReminderEnabled ?? null,
      notificationEffectiveFrom:
        record.management?.notificationEffectiveFrom ?? null,
      timezone: record.timezone,
      actions: record.occurrenceActions,
    })),
  );
}
