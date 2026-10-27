/**
 * Retry-safe synchronization for durable local medication reminders.
 *
 * The local record is the source of truth on this device. Sync reconciles
 * it with the server in dependency order (PatientMedication -> Plan ->
 * Inventory -> pre-sync occurrence actions), persisting every server ID as
 * soon as it is known. A response lost at any step is safe to replay:
 * creation carries stable client_id values (resolved server-side to the
 * original rows) and every request carries an endpoint-scoped idempotency
 * key derived from the record's stable attempt root.
 *
 * Medication schedules are never blindly overwritten: before updating an
 * already-synced plan, the current server plan is read back. If it changed
 * since this device last synced it (and does not already equal the local
 * intent), the record enters an explicit conflict state and no PATCH is
 * sent.
 */
import { NetworkError, SalamatError } from "@/src/lib/api/errors";
import {
  medicationApi,
  type MedicationPlanResponse,
} from "@/src/lib/api/endpoints/medication";
import {
  reminderApi,
  type ReminderOccurrence,
} from "@/src/lib/api/endpoints/reminder";
import { planSubmitError } from "@/src/features/treatment/utils/planSubmitErrors";

import { scopedIdempotencyKey } from "../engine/medicationPlanMapper";
import type { MedicationWizardApi } from "../engine/medicationWizardSubmit";
import { useLocalMedicationReminderStore } from "./localMedicationReminderStore";
import {
  hasPendingServerWork,
  type LocalMedicationReminderRecord,
  type LocalReminderSyncError,
  type LocalReminderSyncState,
} from "./localMedicationReminder.types";

export interface LocalMedicationSyncApi extends MedicationWizardApi {
  listMedicationPlans: (
    patientId?: string,
  ) => Promise<MedicationPlanResponse[]>;
  updatePatientMedication: (
    patientId: string | undefined,
    patientMedicationId: string,
    payload: Record<string, unknown>,
    idempotencyKey?: string,
  ) => Promise<unknown>;
  updateMedicationPlan: (
    patientId: string | undefined,
    planId: string,
    payload: Record<string, unknown>,
    idempotencyKey?: string,
  ) => Promise<unknown>;
  deleteMedicationPlan: (
    patientId: string | undefined,
    planId: string,
    idempotencyKey?: string,
  ) => Promise<unknown>;
  getOccurrenceRange: (
    fromIso: string,
    toIso: string,
    patientId?: string,
  ) => Promise<ReminderOccurrence[]>;
  completeOccurrence: (
    id: string,
    reason?: string,
    idempotencyKey?: string,
  ) => Promise<unknown>;
  skipOccurrence: (
    id: string,
    reason?: string,
    idempotencyKey?: string,
  ) => Promise<unknown>;
  updateOccurrence: (
    id: string,
    payload: { override_time?: string; override_dose?: string; note?: string },
    idempotencyKey?: string,
  ) => Promise<unknown>;
}

export function defaultLocalMedicationSyncApi(): LocalMedicationSyncApi {
  return {
    createPatientMedication: (patientId, payload, key) =>
      medicationApi.createPatientMedication(patientId, payload, key),
    createMedicationPlan: (patientId, payload, key) =>
      medicationApi.createMedicationPlan(patientId, payload, key),
    createMedicationInventory: (patientId, payload, key) =>
      medicationApi.createMedicationInventory(patientId, payload, key),
    listMedicationPlans: (patientId) =>
      medicationApi.listMedicationPlans(patientId),
    updatePatientMedication: (patientId, id, payload, key) =>
      medicationApi.updatePatientMedication(patientId, id, payload, key),
    updateMedicationPlan: (patientId, id, payload, key) =>
      medicationApi.updateMedicationPlan(patientId, id, payload, key),
    deleteMedicationPlan: (patientId, id, key) =>
      medicationApi.deleteMedicationPlan(patientId, id, key),
    getOccurrenceRange: (from, to, patientId) =>
      reminderApi.getOccurrenceRange(from, to, patientId),
    completeOccurrence: (id, reason, key) =>
      reminderApi.completeOccurrence(id, reason, key),
    skipOccurrence: (id, reason, key) =>
      reminderApi.skipOccurrence(id, reason, key),
    updateOccurrence: (id, payload, key) =>
      reminderApi.updateOccurrence(id, payload, key),
  };
}

class LocalSyncConflictError extends Error {
  readonly status = 409;
  readonly code = "CONFLICT";
}

export interface ClassifiedSyncFailure {
  state: Exclude<
    LocalReminderSyncState,
    "pending" | "syncing" | "synced" | "local_only_cancelled"
  >;
  error: LocalReminderSyncError;
  retryAfterMs: number | null;
}

function errorStatus(error: unknown): number | undefined {
  if (error instanceof SalamatError) return error.status;
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    if (typeof record.status === "number") return record.status;
    const response = record.response;
    if (response && typeof response === "object") {
      const status = (response as Record<string, unknown>).status;
      if (typeof status === "number") return status;
    }
  }
  return undefined;
}

function errorCode(error: unknown): string | undefined {
  if (error instanceof SalamatError) return error.code;
  if (error && typeof error === "object") {
    const code = (error as Record<string, unknown>).code;
    if (typeof code === "string") return code;
  }
  return undefined;
}

/** Permanent vs transient vs conflict — the distinction sync must not blur. */
export function classifyLocalSyncFailure(
  error: unknown,
  attemptCount: number,
  now: Date = new Date(),
): ClassifiedSyncFailure {
  const status = errorStatus(error);
  const code = errorCode(error);
  const message = planSubmitError(error);
  const base = { message, status, code, at: now.toISOString() };
  const backoff = Math.min(
    15 * 60 * 1000,
    30 * 1000 * 2 ** Math.min(Math.max(attemptCount - 1, 0), 5),
  );

  if (status === 409 || code === "CONFLICT") {
    return {
      state: "conflict",
      error: { ...base, kind: "conflict" },
      retryAfterMs: null,
    };
  }
  if (status === 401 || status === 403 || code === "UNAUTHORIZED" || code === "FORBIDDEN") {
    return {
      state: "retryable_failure",
      error: { ...base, kind: "auth" },
      retryAfterMs: 5 * 60 * 1000,
    };
  }
  if (status === 404 || code === "NOT_FOUND") {
    return {
      state: "conflict",
      error: { ...base, kind: "not_found" },
      retryAfterMs: null,
    };
  }
  if (status === 400 || status === 422 || code === "VALIDATION_ERROR") {
    return {
      state: "permanent_failure",
      error: { ...base, kind: "validation" },
      retryAfterMs: null,
    };
  }
  if (status === 429 || code === "RATE_LIMITED") {
    return {
      state: "retryable_failure",
      error: { ...base, kind: "rate_limited" },
      retryAfterMs: Math.max(backoff, 60 * 1000),
    };
  }
  if (status !== undefined && status >= 500) {
    return {
      state: "retryable_failure",
      error: { ...base, kind: "server" },
      retryAfterMs: backoff,
    };
  }
  if (error instanceof NetworkError || status === undefined) {
    return {
      state: "retryable_failure",
      error: { ...base, kind: "network" },
      retryAfterMs: backoff,
    };
  }
  return {
    state: "retryable_failure",
    error: { ...base, kind: "unknown" },
    retryAfterMs: backoff,
  };
}

type ScheduleLike = Partial<{
  plan_type: string | null;
  start_date: string | null;
  end_date: string | null;
  frequency_count: number | null;
  frequency_unit: string | null;
  specific_days: string[] | null;
  time_of_day: string[] | null;
  cycle_on_days: number | null;
  cycle_off_days: number | null;
  quantity_per_dose: string | null;
}>;

/** Canonical schedule fingerprint used for lost-response/conflict checks. */
export function medicationScheduleSignature(schedule: ScheduleLike): string {
  return JSON.stringify({
    plan_type: schedule.plan_type ?? null,
    start_date: schedule.start_date ? String(schedule.start_date).slice(0, 10) : null,
    end_date: schedule.end_date ? String(schedule.end_date).slice(0, 10) : null,
    frequency_count: schedule.frequency_count ?? null,
    frequency_unit: schedule.frequency_unit ?? null,
    specific_days: schedule.specific_days
      ? [...schedule.specific_days].sort()
      : null,
    time_of_day: schedule.time_of_day
      ? [...schedule.time_of_day].map((t) => String(t).slice(0, 5)).sort()
      : null,
    cycle_on_days: schedule.cycle_on_days ?? null,
    cycle_off_days: schedule.cycle_off_days ?? null,
    quantity_per_dose: schedule.quantity_per_dose ?? null,
  });
}

function fieldOf(value: unknown, field: string): string | undefined {
  if (!value || typeof value !== "object") return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record[field] === "string" && record[field]) {
    return record[field] as string;
  }
  const data = record.data;
  if (data && typeof data === "object") {
    const nested = (data as Record<string, unknown>)[field];
    if (typeof nested === "string" && nested) return nested;
  }
  return undefined;
}

const store = () => useLocalMedicationReminderStore.getState();

async function patchRecord(
  localId: string,
  patch: Partial<LocalMedicationReminderRecord>,
): Promise<LocalMedicationReminderRecord | null> {
  return store().updateRecord(localId, (current) => ({
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  }));
}

async function assertNoServerScheduleConflict(
  api: LocalMedicationSyncApi,
  record: LocalMedicationReminderRecord,
): Promise<MedicationPlanResponse> {
  const planId = record.server.planId;
  if (!planId) throw new LocalSyncConflictError("server plan id missing");
  const plans = await api.listMedicationPlans(record.submission.patientId);
  const serverPlan = plans.find((plan) => plan.plan_id === planId);
  if (!serverPlan) {
    throw new LocalSyncConflictError("server plan no longer exists");
  }
  if (serverPlan.client_id && serverPlan.client_id !== record.planClientId) {
    throw new LocalSyncConflictError("server plan belongs to another local reminder");
  }
  const serverSignature = medicationScheduleSignature(serverPlan);
  const localSignature = medicationScheduleSignature(record.submission.schedule);
  if (serverSignature === localSignature) return serverPlan;
  const changedSinceSync =
    !!record.serverPlanUpdatedAt &&
    !!serverPlan.updated_at &&
    serverPlan.updated_at !== record.serverPlanUpdatedAt;
  const differsFromLastSynced =
    !!record.lastSyncedScheduleSignature &&
    serverSignature !== record.lastSyncedScheduleSignature;
  if (changedSinceSync || differsFromLastSynced) {
    throw new LocalSyncConflictError(
      "medication schedule changed on the server since this device last synced it",
    );
  }
  return serverPlan;
}

async function syncOccurrenceActions(
  api: LocalMedicationSyncApi,
  localId: string,
): Promise<void> {
  const record = store().records.find((r) => r.localId === localId);
  if (!record?.server.planId || record.activeState !== "active") return;
  const pending = Object.entries(record.occurrenceActions).filter(
    ([, action]) => action.syncState === "pending" || action.syncState === "unmatched",
  );
  for (const [dueAtIso, action] of pending) {
    const dueMs = Date.parse(dueAtIso);
    if (!Number.isFinite(dueMs)) continue;
    const from = new Date(dueMs - 60_000).toISOString();
    const to = new Date(dueMs + 60_000).toISOString();
    let occurrences: ReminderOccurrence[];
    try {
      occurrences = await api.getOccurrenceRange(
        from,
        to,
        record.submission.patientId,
      );
    } catch {
      // Schedule sync already succeeded; action reconciliation retries on
      // the next pass without invalidating that result.
      continue;
    }
    const match = occurrences.find(
      (occurrence) =>
        Date.parse(occurrence.due_at) === dueMs &&
        occurrence.reminder?.entity_id === record.server.planId,
    );
    const setAction = async (
      syncState: "synced" | "conflict" | "unmatched",
      serverOccurrenceId?: string,
    ) => {
      await store().updateRecord(localId, (current) => ({
        ...current,
        occurrenceActions: {
          ...current.occurrenceActions,
          [dueAtIso]: {
            ...current.occurrenceActions[dueAtIso],
            syncState,
            serverOccurrenceId,
          },
        },
        updatedAt: new Date().toISOString(),
      }));
    };
    if (!match) {
      await setAction("unmatched");
      continue;
    }
    const serverStatus = String(match.status).toUpperCase();
    const terminal = ["COMPLETED", "SKIPPED", "MISSED", "CANCELLED"].includes(
      serverStatus,
    );
    if (terminal) {
      const same =
        (action.status === "completed" && serverStatus === "COMPLETED") ||
        (action.status === "skipped" && serverStatus === "SKIPPED");
      await setAction(same ? "synced" : "conflict", match.occurrence_id);
      continue;
    }
    try {
      const key = `${record.attemptKey}-occurrence-${dueMs}`;
      if (action.status === "completed") {
        await api.completeOccurrence(match.occurrence_id, undefined, key);
      } else if (action.status === "skipped") {
        await api.skipOccurrence(match.occurrence_id, undefined, key);
      } else {
        await api.updateOccurrence(
          match.occurrence_id,
          {
            override_time: action.overrideTime,
            override_dose: action.overrideDose,
            note: action.note,
          },
          key,
        );
      }
      await setAction("synced", match.occurrence_id);
    } catch (error) {
      if (classifyLocalSyncFailure(error, 1).state === "conflict") {
        await setAction("conflict", match.occurrence_id);
      }
      // Transient failures stay pending for the next pass.
    }
  }
}

async function syncCreateOrUpdateStages(
  api: LocalMedicationSyncApi,
  snapshot: LocalMedicationReminderRecord,
): Promise<void> {
  const revision = snapshot.revision;
  const submission = snapshot.submission;
  let working = snapshot;

  // Stage 1 — PatientMedication.
  if (!working.server.patientMedicationId) {
    const created = await api.createPatientMedication(
      submission.patientId,
      submission.patientMedication,
      scopedIdempotencyKey(snapshot.attemptKey, "patient-medication"),
    );
    working =
      (await patchRecord(snapshot.localId, {
        server: {
          ...working.server,
          patientMedicationId: created.patient_medication_id,
        },
        patientMedicationSyncedRevision: revision,
      })) ?? working;
  } else if ((working.patientMedicationSyncedRevision ?? 0) < revision) {
    const { client_id: _clientId, ...payload } = submission.patientMedication;
    await api.updatePatientMedication(
      submission.patientId,
      working.server.patientMedicationId,
      payload as unknown as Record<string, unknown>,
      `${snapshot.attemptKey}-patient-medication-r${revision}`,
    );
    working =
      (await patchRecord(snapshot.localId, {
        patientMedicationSyncedRevision: revision,
      })) ?? working;
  }

  const patientMedicationId = working.server.patientMedicationId;
  if (!patientMedicationId) throw new Error("patient medication id unresolved");

  // Stage 2 — MedicationPlan.
  if (!working.server.planId) {
    const created = await api.createMedicationPlan(
      submission.patientId,
      {
        ...submission.schedule,
        client_id: snapshot.planClientId,
        patient_medication_id: patientMedicationId,
      },
      scopedIdempotencyKey(snapshot.attemptKey, "plan"),
    );
    const planId = fieldOf(created, "plan_id");
    if (!planId) {
      throw new Error("server plan response did not include plan_id");
    }
    working =
      (await patchRecord(snapshot.localId, {
        server: { ...working.server, planId },
        planSyncedRevision: revision,
        serverPlanUpdatedAt: fieldOf(created, "updated_at"),
        lastSyncedScheduleSignature: medicationScheduleSignature(
          submission.schedule,
        ),
      })) ?? working;
  } else if ((working.planSyncedRevision ?? 0) < revision) {
    const serverPlan = await assertNoServerScheduleConflict(api, working);
    const alreadyCurrent =
      medicationScheduleSignature(serverPlan) ===
      medicationScheduleSignature(submission.schedule);
    if (!alreadyCurrent) {
      const updated = await api.updateMedicationPlan(
        submission.patientId,
        working.server.planId,
        {
          ...submission.schedule,
          patient_medication_id: patientMedicationId,
        } as unknown as Record<string, unknown>,
        `${snapshot.attemptKey}-plan-r${revision}`,
      );
      working =
        (await patchRecord(snapshot.localId, {
          planSyncedRevision: revision,
          serverPlanUpdatedAt:
            fieldOf(updated, "updated_at") ?? working.serverPlanUpdatedAt,
          lastSyncedScheduleSignature: medicationScheduleSignature(
            submission.schedule,
          ),
        })) ?? working;
    } else {
      working =
        (await patchRecord(snapshot.localId, {
          planSyncedRevision: revision,
          serverPlanUpdatedAt: serverPlan.updated_at,
          lastSyncedScheduleSignature: medicationScheduleSignature(
            submission.schedule,
          ),
        })) ?? working;
    }
  }

  // Stage 3 — optional inventory (server endpoint is an upsert).
  if (
    submission.inventory &&
    (working.inventorySyncedRevision ?? 0) < revision
  ) {
    const inventory = await api.createMedicationInventory(
      submission.patientId,
      {
        ...submission.inventory,
        patient_medication_id: patientMedicationId,
      },
      scopedIdempotencyKey(snapshot.attemptKey, "inventory"),
    );
    await patchRecord(snapshot.localId, {
      server: {
        ...working.server,
        inventoryId:
          fieldOf(inventory, "inventory_id") ?? working.server.inventoryId,
      },
      inventorySyncedRevision: revision,
    });
  }
}

const inFlight = new Set<string>();

export interface LocalSyncOutcome {
  localId: string;
  state: LocalReminderSyncState;
}

/** Synchronize one local record. Safe to call repeatedly and concurrently. */
export async function syncLocalMedicationReminder(
  localId: string,
  api: LocalMedicationSyncApi = defaultLocalMedicationSyncApi(),
  options: { force?: boolean } = {},
): Promise<LocalSyncOutcome | null> {
  await store().hydrate();
  const initial = store().records.find((r) => r.localId === localId);
  if (!initial) return null;
  if (inFlight.has(localId)) return { localId, state: initial.syncState };
  if (
    !options.force &&
    (initial.syncState === "permanent_failure" ||
      initial.syncState === "conflict" ||
      initial.syncState === "local_only_cancelled")
  ) {
    return { localId, state: initial.syncState };
  }
  if (
    !options.force &&
    initial.nextRetryAt &&
    Date.parse(initial.nextRetryAt) > Date.now()
  ) {
    return { localId, state: initial.syncState };
  }

  inFlight.add(localId);
  const attemptCount = initial.syncAttemptCount + 1;
  const snapshot =
    (await patchRecord(localId, {
      syncState: "syncing",
      syncAttemptCount: attemptCount,
      lastSyncAttemptAt: new Date().toISOString(),
    })) ?? initial;

  try {
    if (snapshot.activeState === "cancelled") {
      if (!snapshot.server.planId) {
        // A create may have landed before its response was lost. Replaying
        // the stable client identities resolves the server rows so the
        // cancellation below cannot orphan an active server plan.
        await syncCreateOrUpdateStages(api, snapshot);
      }
      const withIds = store().records.find((r) => r.localId === localId);
      if (withIds?.server.planId) {
        try {
          await api.deleteMedicationPlan(
            snapshot.submission.patientId,
            withIds.server.planId,
            `${snapshot.attemptKey}-cancel-r${snapshot.revision}`,
          );
        } catch (error) {
          if (classifyLocalSyncFailure(error, attemptCount).error.kind !== "not_found") {
            throw error;
          }
          // Already gone server-side: the cancellation goal is met.
        }
      }
    } else {
      await syncCreateOrUpdateStages(api, snapshot);
      await syncOccurrenceActions(api, localId);
    }

    const latest = store().records.find((r) => r.localId === localId);
    if (!latest) return null;
    const fullyCurrent = latest.revision === snapshot.revision;
    const actionStates = Object.values(latest.occurrenceActions).map(
      (action) => action.syncState,
    );
    const hasActionConflict = actionStates.includes("conflict");
    const hasPendingAction = actionStates.some(
      (state) => state === "pending" || state === "unmatched",
    );
    const final = await patchRecord(localId, {
      syncedRevision: Math.max(latest.syncedRevision, Math.min(snapshot.revision, latest.revision)),
      // A synced schedule must not be reported as a fully synced reminder
      // while a locally taken/skipped dose is still unmatched or disagrees
      // with the server occurrence.
      syncState: hasActionConflict
        ? "conflict"
        : fullyCurrent && !hasPendingAction
          ? "synced"
          : "pending",
      nextRetryAt: undefined,
      lastSyncError: undefined,
    });
    return { localId, state: final?.syncState ?? latest.syncState };
  } catch (error) {
    const classified = classifyLocalSyncFailure(error, attemptCount);
    const failed = await patchRecord(localId, {
      syncState: classified.state,
      lastSyncError: classified.error,
      nextRetryAt:
        classified.retryAfterMs === null
          ? undefined
          : new Date(Date.now() + classified.retryAfterMs).toISOString(),
    });
    return { localId, state: failed?.syncState ?? classified.state };
  } finally {
    inFlight.delete(localId);
  }
}

function isEligible(record: LocalMedicationReminderRecord): boolean {
  if (
    record.syncState === "permanent_failure" ||
    record.syncState === "conflict" ||
    record.syncState === "local_only_cancelled"
  ) {
    return false;
  }
  const pendingActions = Object.values(record.occurrenceActions).some(
    (action) =>
      action.syncState === "pending" || action.syncState === "unmatched",
  );
  return hasPendingServerWork(record) || pendingActions;
}

/** Synchronize every eligible record owned by the signed-in account. */
export async function processLocalMedicationReminders(
  ownerUserId: string | null | undefined,
  api: LocalMedicationSyncApi = defaultLocalMedicationSyncApi(),
): Promise<LocalSyncOutcome[]> {
  if (!ownerUserId) return [];
  await store().hydrate();
  const eligible = store().records.filter(
    (record) => record.ownerUserId === ownerUserId && isEligible(record),
  );
  const outcomes: LocalSyncOutcome[] = [];
  for (const record of eligible) {
    const outcome = await syncLocalMedicationReminder(record.localId, api);
    if (outcome) outcomes.push(outcome);
  }
  return outcomes;
}
