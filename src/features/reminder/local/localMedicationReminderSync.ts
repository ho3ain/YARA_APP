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
  type CreateMedicationInventoryEventRequest,
  type MedicationInventoryResponse,
  type MedicationInventorySettingsRequest,
  type MedicationPlanResponse,
  type PatientMedicationResponse,
} from "@/src/lib/api/endpoints/medication";
import {
  reminderApi,
  type ReminderOccurrence,
} from "@/src/lib/api/endpoints/reminder";
import { planSubmitError } from "@/src/features/treatment/utils/planSubmitErrors";

import { scopedIdempotencyKey } from "../engine/medicationPlanMapper";
import type { MedicationWizardApi } from "../engine/medicationWizardSubmit";
import {
  buildManagedPatientMedicationPayload,
  canonicalMedicationSignature,
  getLocalMedicationManagement,
  hasPendingManagementWork,
  medicationPlanManagementSignature,
  patientMedicationManagementSignature,
} from "./localMedicationManagement";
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
  getPatientMedication: (
    patientId: string | undefined,
    patientMedicationId: string,
  ) => Promise<PatientMedicationResponse>;
  getMedicationInventory: (
    patientId: string | undefined,
    patientMedicationId: string,
  ) => Promise<MedicationInventoryResponse>;
  updateMedicationInventorySettings: (
    patientId: string | undefined,
    patientMedicationId: string,
    payload: MedicationInventorySettingsRequest,
    idempotencyKey?: string,
  ) => Promise<MedicationInventoryResponse>;
  applyMedicationInventoryEvent: (
    patientId: string | undefined,
    patientMedicationId: string,
    payload: CreateMedicationInventoryEventRequest,
    idempotencyKey?: string,
  ) => Promise<unknown>;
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
    getPatientMedication: (patientId, id) =>
      medicationApi.getPatientMedication(patientId, id),
    getMedicationInventory: (patientId, id) =>
      medicationApi.getMedicationInventory(patientId, id),
    updateMedicationInventorySettings: (patientId, id, payload, key) =>
      medicationApi.updateMedicationInventorySettings(
        patientId,
        id,
        payload,
        key,
      ),
    applyMedicationInventoryEvent: (patientId, id, payload, key) =>
      medicationApi.applyMedicationInventoryEvent(patientId, id, payload, key),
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
  if (code === "PATIENT_PROFILE_REQUIRED") {
    // The local reminder is not in conflict with a server version: its
    // subject simply has not been created yet. Keep the exact durable
    // submission retryable so completing the optional profile can finish
    // the staged sync without recreating or editing the medication.
    return {
      state: "retryable_failure",
      error: { ...base, kind: "patient_profile_required" },
      retryAfterMs: 5 * 60 * 1000,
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
  weekend_days: string[] | null;
  weekend_time_of_day: string[] | null;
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
    weekend_days: schedule.weekend_days
      ? [...schedule.weekend_days].sort()
      : null,
    weekend_time_of_day: schedule.weekend_time_of_day
      ? [...schedule.weekend_time_of_day]
          .map((t) => String(t).slice(0, 5))
          .sort()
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

async function patchManagement(
  localId: string,
  patch: Partial<LocalMedicationReminderRecord>,
  managementPatch: Partial<
    NonNullable<LocalMedicationReminderRecord["management"]>
  >,
): Promise<LocalMedicationReminderRecord | null> {
  return store().updateRecord(localId, (current) => ({
    ...current,
    ...patch,
    management: {
      ...getLocalMedicationManagement(current),
      ...managementPatch,
    },
    updatedAt: new Date().toISOString(),
  }));
}

function serverPatientMedicationSignature(
  server: PatientMedicationResponse,
  localClientId?: string,
): string {
  return canonicalMedicationSignature({
    // Older server records can predate client_id. Adoption assigns a stable
    // local reconciliation id but the update API cannot alter server identity.
    client_id: server.client_id ?? localClientId ?? undefined,
    medication_id: server.medication_id ?? undefined,
    custom_name: server.custom_name ?? undefined,
    is_active: server.is_active,
    condition_state: server.condition_state,
    condition_id: server.condition_id ?? undefined,
    condition_custom: server.condition_custom ?? undefined,
    intake_advice: server.intake_advice ?? null,
    appearance_icon: server.appearance_icon ?? null,
    appearance_color: server.appearance_color ?? null,
    critical_reminder_enabled: server.critical_reminder_enabled ?? false,
  });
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
  const managementAtStart = getLocalMedicationManagement(snapshot);
  const desiredPatientMedication = buildManagedPatientMedicationPayload(
    snapshot,
    managementAtStart,
  );
  const desiredPatientMedicationSignature =
    patientMedicationManagementSignature(snapshot, managementAtStart);

  // Stage 1 — PatientMedication.
  if (!working.server.patientMedicationId) {
    const created = await api.createPatientMedication(
      submission.patientId,
      desiredPatientMedication,
      scopedIdempotencyKey(snapshot.attemptKey, "patient-medication"),
    );
    working =
      (await patchManagement(
        snapshot.localId,
        {
          server: {
            ...working.server,
            patientMedicationId: created.patient_medication_id,
          },
          patientMedicationSyncedRevision: revision,
        },
        {
          serverPatientMedicationUpdatedAt: created.updated_at,
          syncedPatientMedicationSignature:
            desiredPatientMedicationSignature,
        },
      )) ?? working;
  } else {
    const patientMedicationDirty =
      managementAtStart.syncedPatientMedicationSignature
        ? managementAtStart.syncedPatientMedicationSignature !==
          desiredPatientMedicationSignature
        : (working.patientMedicationSyncedRevision ?? 0) < revision;
    if (patientMedicationDirty) {
      const serverPatientMedication = await api.getPatientMedication(
        submission.patientId,
        working.server.patientMedicationId,
      );
      if (
        serverPatientMedication.client_id &&
        serverPatientMedication.client_id !==
          snapshot.patientMedicationClientId
      ) {
        throw new LocalSyncConflictError(
          "server patient medication belongs to another local reminder",
        );
      }
      const serverSignature = serverPatientMedicationSignature(
        serverPatientMedication,
        snapshot.patientMedicationClientId,
      );
      if (serverSignature === desiredPatientMedicationSignature) {
        working =
          (await patchManagement(
            snapshot.localId,
            { patientMedicationSyncedRevision: revision },
            {
              serverPatientMedicationUpdatedAt:
                serverPatientMedication.updated_at,
              syncedPatientMedicationSignature:
                desiredPatientMedicationSignature,
            },
          )) ?? working;
      } else {
        const knownUpdatedAt =
          managementAtStart.serverPatientMedicationUpdatedAt;
        if (
          knownUpdatedAt &&
          serverPatientMedication.updated_at !== knownUpdatedAt
        ) {
          throw new LocalSyncConflictError(
            "patient medication changed on the server since this device last synced it",
          );
        }
        if (
          managementAtStart.syncedPatientMedicationSignature &&
          serverSignature !==
            managementAtStart.syncedPatientMedicationSignature
        ) {
          throw new LocalSyncConflictError(
            "patient medication changed on the server since this device last synced it",
          );
        }
        const { client_id: _clientId, ...payload } =
          desiredPatientMedication;
        const updated = await api.updatePatientMedication(
          submission.patientId,
          working.server.patientMedicationId,
          {
            ...payload,
            expected_updated_at: serverPatientMedication.updated_at,
          } as unknown as Record<string, unknown>,
          `${snapshot.attemptKey}-patient-medication-r${revision}`,
        );
        working =
          (await patchManagement(
            snapshot.localId,
            { patientMedicationSyncedRevision: revision },
            {
              serverPatientMedicationUpdatedAt:
                fieldOf(updated, "updated_at") ??
                serverPatientMedication.updated_at,
              syncedPatientMedicationSignature:
                desiredPatientMedicationSignature,
            },
          )) ?? working;
      }
    } else if (!managementAtStart.syncedPatientMedicationSignature) {
      working =
        (await patchManagement(
          snapshot.localId,
          { patientMedicationSyncedRevision: revision },
          {
            syncedPatientMedicationSignature:
              desiredPatientMedicationSignature,
          },
        )) ?? working;
    }
  }

  const patientMedicationId = working.server.patientMedicationId;
  if (!patientMedicationId) throw new Error("patient medication id unresolved");

  // Stage 2 — MedicationPlan.
  const desiredPlanSignature = medicationPlanManagementSignature(snapshot);
  const managementBeforePlan = getLocalMedicationManagement(working);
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
      (await patchManagement(
        snapshot.localId,
        {
          server: { ...working.server, planId },
          planSyncedRevision: revision,
          serverPlanUpdatedAt: fieldOf(created, "updated_at"),
          lastSyncedScheduleSignature: medicationScheduleSignature(
            submission.schedule,
          ),
        },
        {
          serverMedicationPlanUpdatedAt: fieldOf(created, "updated_at"),
          syncedMedicationPlanSignature: desiredPlanSignature,
        },
      )) ?? working;
  } else if (
    managementBeforePlan.syncedMedicationPlanSignature
      ? managementBeforePlan.syncedMedicationPlanSignature !==
        desiredPlanSignature
      : (working.planSyncedRevision ?? 0) < revision
  ) {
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
          expected_updated_at: serverPlan.updated_at,
        } as unknown as Record<string, unknown>,
        `${snapshot.attemptKey}-plan-r${revision}`,
      );
      working =
        (await patchManagement(
          snapshot.localId,
          {
            planSyncedRevision: revision,
            serverPlanUpdatedAt:
              fieldOf(updated, "updated_at") ?? working.serverPlanUpdatedAt,
            lastSyncedScheduleSignature: medicationScheduleSignature(
              submission.schedule,
            ),
          },
          {
            serverMedicationPlanUpdatedAt:
              fieldOf(updated, "updated_at") ?? serverPlan.updated_at,
            syncedMedicationPlanSignature: desiredPlanSignature,
          },
        )) ?? working;
    } else {
      working =
        (await patchManagement(
          snapshot.localId,
          {
            planSyncedRevision: revision,
            serverPlanUpdatedAt: serverPlan.updated_at,
            lastSyncedScheduleSignature: medicationScheduleSignature(
              submission.schedule,
            ),
          },
          {
            serverMedicationPlanUpdatedAt: serverPlan.updated_at,
            syncedMedicationPlanSignature: desiredPlanSignature,
          },
        )) ?? working;
    }
  } else if (working.server.planId) {
    working =
      (await patchManagement(
        snapshot.localId,
        { planSyncedRevision: revision },
        {
          serverMedicationPlanUpdatedAt:
            managementBeforePlan.serverMedicationPlanUpdatedAt ??
            working.serverPlanUpdatedAt,
          syncedMedicationPlanSignature: desiredPlanSignature,
        },
      )) ?? working;
  }

  // Stage 3 — inventory baseline, then settings, then the ordered ledger.
  // The baseline payload intentionally carries the ORIGINAL setup counts;
  // package/correction events captured after setup replay after it, so a
  // pre-sync stock change is neither lost nor applied twice.
  let latestForInventory =
    store().records.find((record) => record.localId === snapshot.localId) ??
    working;
  let inventoryState =
    getLocalMedicationManagement(latestForInventory).inventory;
  if (inventoryState) {
    if (!inventoryState.serverBaselineCreated) {
      let existingInventory: MedicationInventoryResponse | null = null;
      try {
        existingInventory = await api.getMedicationInventory(
          submission.patientId,
          patientMedicationId,
        );
      } catch (error) {
        if (classifyLocalSyncFailure(error, 1).error.kind !== "not_found") {
          throw error;
        }
      }

      const baselineInventory =
        existingInventory ??
        ((await api.createMedicationInventory(
          submission.patientId,
          {
            patient_medication_id: patientMedicationId,
            initial_count: inventoryState.baselineInitialCount,
            remaining_count: inventoryState.baselineRemainingCount,
            refill_threshold: inventoryState.refillThreshold,
            refill_reminder_enabled: inventoryState.refillReminderEnabled,
          },
          scopedIdempotencyKey(snapshot.attemptKey, "inventory"),
        )) as MedicationInventoryResponse);
      const baselineInventoryId =
        baselineInventory.inventory_id ??
        fieldOf(baselineInventory, "inventory_id");
      const baselineUpdatedAt =
        baselineInventory.updated_at ??
        fieldOf(baselineInventory, "updated_at");
      latestForInventory =
        (await store().updateRecord(snapshot.localId, (current) => {
          const management = getLocalMedicationManagement(current);
          if (!management.inventory) return current;
          return {
            ...current,
            server: {
              ...current.server,
              inventoryId: baselineInventoryId ?? current.server.inventoryId,
            },
            management: {
              ...management,
              inventory: {
                ...management.inventory,
                serverInventoryId:
                  baselineInventoryId ??
                  management.inventory.serverInventoryId,
                serverUpdatedAt: baselineUpdatedAt,
                serverBaselineCreated: true,
                settingsDirty:
                  management.inventory.settingsDirty ||
                  (existingInventory
                    ? existingInventory.refill_threshold !==
                        management.inventory.refillThreshold ||
                      (existingInventory.refill_reminder_enabled ?? true) !==
                        management.inventory.refillReminderEnabled
                    : false),
                events: management.inventory.events.map((event) =>
                  event.type === "initial_setup"
                    ? { ...event, syncStatus: "synced" as const }
                    : event,
                ),
              },
            },
            updatedAt: new Date().toISOString(),
          };
        })) ?? latestForInventory;
      inventoryState = getLocalMedicationManagement(latestForInventory).inventory;
    }

    if (inventoryState?.settingsDirty) {
      let expectedUpdatedAt = inventoryState.serverUpdatedAt;
      if (!expectedUpdatedAt) {
        const currentInventory = await api.getMedicationInventory(
          submission.patientId,
          patientMedicationId,
        );
        expectedUpdatedAt = currentInventory.updated_at;
      }
      const updatedInventory = await api.updateMedicationInventorySettings(
        submission.patientId,
        patientMedicationId,
        {
          refill_threshold: inventoryState.refillThreshold,
          refill_reminder_enabled: inventoryState.refillReminderEnabled,
          expected_updated_at: expectedUpdatedAt,
        },
        `${snapshot.attemptKey}-inventory-settings-r${revision}`,
      );
      latestForInventory =
        (await store().updateRecord(snapshot.localId, (current) => {
          const management = getLocalMedicationManagement(current);
          if (!management.inventory) return current;
          return {
            ...current,
            server: {
              ...current.server,
              inventoryId:
                updatedInventory.inventory_id ?? current.server.inventoryId,
            },
            management: {
              ...management,
              inventory: {
                ...management.inventory,
                serverInventoryId:
                  updatedInventory.inventory_id ??
                  management.inventory.serverInventoryId,
                serverUpdatedAt: updatedInventory.updated_at,
                settingsDirty: false,
              },
            },
            updatedAt: new Date().toISOString(),
          };
        })) ?? latestForInventory;
    }

    const pendingEvents = (
      managementAtStart.inventory?.events ??
      getLocalMedicationManagement(latestForInventory).inventory?.events ??
      []
    ).filter(
      (event) =>
        event.syncStatus === "pending" && event.type !== "initial_setup",
    );
    for (const event of pendingEvents) {
      if (
        event.type !== "package_added" &&
        event.type !== "manual_adjustment"
      ) {
        continue;
      }
      const applied = await api.applyMedicationInventoryEvent(
        submission.patientId,
        patientMedicationId,
        {
          client_event_id: event.clientEventId,
          event_type: event.type,
          // The local event stores whole units the user counted; the API
          // contract for that is quantity_delta (package_count would mean
          // "number of packages" and require a package size we must not guess).
          quantity_delta:
            event.type === "package_added" ? event.deltaCount : undefined,
          target_remaining_count: event.targetRemainingCount,
          expected_remaining_count: event.expectedRemainingCount,
          note: event.reason ?? null,
        },
        `${snapshot.attemptKey}-inventory-event-${event.clientEventId}`,
      );
      const appliedShape = applied as {
        inventory?: { inventory_id?: string; updated_at?: string };
        event?: { event_id?: string };
      } | null;
      const appliedServerEventId =
        appliedShape?.event?.event_id ?? fieldOf(applied, "event_id");
      const appliedInventoryUpdatedAt = appliedShape?.inventory?.updated_at;
      latestForInventory =
        (await store().updateRecord(snapshot.localId, (current) => {
          const management = getLocalMedicationManagement(current);
          if (!management.inventory) return current;
          return {
            ...current,
            server: {
              ...current.server,
              inventoryId:
                appliedShape?.inventory?.inventory_id ??
                current.server.inventoryId,
            },
            management: {
              ...management,
              inventory: {
                ...management.inventory,
                serverInventoryId:
                  appliedShape?.inventory?.inventory_id ??
                  management.inventory.serverInventoryId,
                // The apply response carries the post-event inventory row,
                // so its updated_at is current; without it the timestamp is
                // stale and cleared (the settings path re-reads it first).
                serverUpdatedAt: appliedInventoryUpdatedAt,
                events: management.inventory.events.map((candidate) =>
                  candidate.clientEventId === event.clientEventId
                    ? {
                        ...candidate,
                        syncStatus: "synced" as const,
                        serverEventId:
                          appliedServerEventId ?? candidate.serverEventId,
                      }
                    : candidate,
                ),
              },
            },
            updatedAt: new Date().toISOString(),
          };
        })) ?? latestForInventory;
    }

    if (pendingEvents.length > 0) {
      try {
        const currentInventory = await api.getMedicationInventory(
          submission.patientId,
          patientMedicationId,
        );
        latestForInventory =
          (await store().updateRecord(snapshot.localId, (current) => {
            const management = getLocalMedicationManagement(current);
            if (!management.inventory) return current;
            return {
              ...current,
              server: {
                ...current.server,
                inventoryId:
                  currentInventory.inventory_id ?? current.server.inventoryId,
              },
              management: {
                ...management,
                inventory: {
                  ...management.inventory,
                  serverInventoryId:
                    currentInventory.inventory_id ??
                    management.inventory.serverInventoryId,
                  serverUpdatedAt: currentInventory.updated_at,
                },
              },
              updatedAt: new Date().toISOString(),
            };
          })) ?? latestForInventory;
      } catch {
        // The events themselves are durably marked synced. A missing
        // inventory timestamp only means the next settings sync reads it
        // first (handled above), so it must not fail this stage.
      }
    }

    await patchRecord(snapshot.localId, {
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
  // `local_only_cancelled` is only assigned when the store proved the
  // record never reached the server. `force` may retry real server work,
  // but it must never create a server medication/plan solely so the
  // cancellation path can delete it again.
  if (initial.syncState === "local_only_cancelled") {
    return { localId, state: initial.syncState };
  }
  if (
    !options.force &&
    (initial.syncState === "permanent_failure" ||
      initial.syncState === "conflict")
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
    const hasPendingManagement = hasPendingManagementWork(latest);
    const final = await patchRecord(localId, {
      syncedRevision: Math.max(latest.syncedRevision, Math.min(snapshot.revision, latest.revision)),
      // A synced schedule must not be reported as a fully synced reminder
      // while a locally taken/skipped dose is still unmatched or disagrees
      // with the server occurrence.
      syncState: hasActionConflict
        ? "conflict"
        : fullyCurrent && !hasPendingAction && !hasPendingManagement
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
  return (
    hasPendingServerWork(record) ||
    pendingActions ||
    hasPendingManagementWork(record)
  );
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
