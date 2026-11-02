/**
 * Server -> local-first adoption and refresh for medication management.
 *
 * A medication that only exists on the server (created by another device or
 * an older app version) becomes manageable on this device by adopting it
 * into the SAME durable local record model the wizard creates — never a
 * parallel store. Adoption is deliberately conservative:
 *
 *   - it proceeds only when exactly one server plan belongs to the
 *     PatientMedication (the plan list has no primary/active marker, so
 *     choosing among several would be a guess);
 *   - it only adopts plan shapes the wizard can faithfully re-express;
 *   - the timezone comes from the backend schedule preview (the patient's
 *     stored timezone), never from this device's region settings.
 *
 * Refresh is the read-only counterpart for an already-adopted, fully synced
 * record: it re-reads the server truth (including inventory consumption
 * recorded elsewhere) and never overwrites pending local work.
 */
import {
  medicationApi,
  type MedicationInventoryEventResponse,
  type MedicationInventoryResponse,
  type MedicationPlanResponse,
  type PatientMedicationResponse,
} from "@/src/lib/api/endpoints/medication";

import {
  buildSchedulePayload,
  type MedicationSchedulePreviewRequest,
  type SchedulePreviewResponse,
} from "../engine/medicationPlanMapper";
import { buildMedicationWizardSubmission } from "../engine/medicationWizardSubmit";
import {
  createInitialWizardDraft,
  type MedicationWizardDraft,
} from "../types/medicationWizard.types";
import {
  getLocalMedicationManagement,
  hasPendingManagementWork,
  managementAfterScheduleEdit,
  medicationPlanManagementSignature,
  patientMedicationManagementSignature,
} from "./localMedicationManagement";
import {
  buildLocalMedicationReminderRecord,
  newLocalUuid,
  useLocalMedicationReminderStore,
} from "./localMedicationReminderStore";
import { medicationScheduleSignature } from "./localMedicationReminderSync";
import type {
  LocalMedicationInventoryEvent,
  LocalMedicationInventoryState,
  LocalMedicationReminderRecord,
} from "./localMedicationReminder.types";

export interface MedicationAdoptionApi {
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
  listMedicationInventoryEvents: (
    patientId: string | undefined,
    patientMedicationId: string,
    limit?: number,
  ) => Promise<MedicationInventoryEventResponse[]>;
  previewMedicationSchedule: (
    patientId: string | undefined,
    payload: MedicationSchedulePreviewRequest,
  ) => Promise<SchedulePreviewResponse>;
}

export function defaultMedicationAdoptionApi(): MedicationAdoptionApi {
  return {
    listMedicationPlans: (patientId) =>
      medicationApi.listMedicationPlans(patientId),
    getPatientMedication: (patientId, id) =>
      medicationApi.getPatientMedication(patientId, id),
    getMedicationInventory: (patientId, id) =>
      medicationApi.getMedicationInventory(patientId, id),
    listMedicationInventoryEvents: (patientId, id, limit) =>
      medicationApi.listMedicationInventoryEvents(patientId, id, limit),
    previewMedicationSchedule: (patientId, payload) =>
      medicationApi.previewMedicationSchedule(patientId, payload),
  };
}

function isNotFound(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as Record<string, unknown>;
  if (record.status === 404) return true;
  const response = record.response as Record<string, unknown> | undefined;
  return response?.status === 404;
}

function dateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  const sliced = String(value).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(sliced) ? sliced : null;
}

function timeOnly(value: string): string {
  return String(value).slice(0, 5);
}

const DIGIT_MAP: Record<string, string> = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

/** Parse the "0.5 قرص" dose string the mapper writes; never guess beyond it. */
export function parseQuantityPerDose(
  raw: string | null | undefined,
): { doseQuantity?: number; unitLabel?: string } {
  if (!raw) return {};
  const normalized = raw
    .split("")
    .map((ch) => DIGIT_MAP[ch] ?? (ch === "٫" || ch === "٬" ? "." : ch))
    .join("")
    .trim();
  const match = normalized.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (!match) return {};
  const quantity = Number(match[1]);
  if (!Number.isFinite(quantity) || quantity <= 0) return {};
  const unit = match[2]?.trim();
  return { doseQuantity: quantity, unitLabel: unit || undefined };
}

/**
 * Reconstruct a wizard draft from one server plan. Returns null when the
 * plan shape cannot be re-expressed by the wizard without inventing data
 * (unknown type/unit, out-of-range counts, half a weekend override…).
 */
export function buildDraftFromServerMedication(
  pm: PatientMedicationResponse,
  plan: MedicationPlanResponse,
  recipient: { name: string; isSelf: boolean },
  inventory: MedicationInventoryResponse | null,
): MedicationWizardDraft | null {
  const draft = createInitialWizardDraft();
  const dose = parseQuantityPerDose(plan.quantity_per_dose);
  draft.medication = {
    medicationId: pm.medication_id ?? undefined,
    dosageForm: pm.medication?.dosage_form,
    medicationName:
      pm.custom_name || pm.medication?.name || "داروی نامشخص",
    genericName: pm.medication?.generic_name ?? null,
    isCustom: !pm.medication_id,
    doseQuantity: dose.doseQuantity,
    unitLabel: dose.unitLabel,
  };
  draft.recipient = {
    patientId: pm.patient_id,
    name: recipient.name,
    isSelf: recipient.isSelf,
  };
  draft.condition = {
    state: pm.condition_state,
    conditionId: pm.condition_id ?? undefined,
    conditionCustom: pm.condition_custom ?? undefined,
  };
  draft.startDate = dateOnly(plan.start_date);
  draft.endDate = dateOnly(plan.end_date);
  if (plan.plan_type !== "as_needed" && !draft.startDate) return null;

  const times = [...(plan.time_of_day ?? [])].map(timeOnly).sort();
  const validTimes = (list: string[], min: number, max: number) =>
    list.length >= min &&
    list.length <= max &&
    list.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) &&
    new Set(list).size === list.length;

  switch (plan.plan_type) {
    case "once_daily":
      if (!validTimes(times, 1, 1)) return null;
      draft.frequencyMode = "onceDaily";
      draft.times = times;
      break;
    case "twice_daily":
      if (!validTimes(times, 2, 2)) return null;
      draft.frequencyMode = "twiceDaily";
      draft.times = times;
      break;
    case "as_needed":
      draft.frequencyMode = "asNeeded";
      draft.times = [];
      break;
    case "multiple_times_daily":
      if (!validTimes(times, 3, 10)) return null;
      draft.frequencyMode = "advanced";
      draft.advancedKind = "multipleTimes";
      draft.multipleTimes = { timesCount: times.length };
      draft.times = times;
      break;
    case "specific_days": {
      const days = [...(plan.specific_days ?? [])].map(String);
      if (
        days.length < 1 ||
        days.some((d) => !/^[1-7]$/.test(d)) ||
        !validTimes(times, 1, 10)
      ) {
        return null;
      }
      draft.frequencyMode = "advanced";
      draft.advancedKind = "specificDays";
      draft.specificDays = { days, timesCount: times.length };
      draft.times = times;
      break;
    }
    case "cyclic":
      if (
        !plan.cycle_on_days ||
        !plan.cycle_off_days ||
        plan.cycle_on_days < 1 ||
        plan.cycle_off_days < 1 ||
        !validTimes(times, 1, 10)
      ) {
        return null;
      }
      draft.frequencyMode = "advanced";
      draft.advancedKind = "cyclic";
      draft.cyclic = {
        onDays: plan.cycle_on_days,
        offDays: plan.cycle_off_days,
        timesCount: times.length,
      };
      draft.times = times;
      break;
    case "interval": {
      const unit = plan.frequency_unit === "minute" && plan.frequency_count === 30 ? "hour" : plan.frequency_unit;
      const value = plan.frequency_unit === "minute" && plan.frequency_count === 30 ? 0.5 : plan.frequency_count;
      if (
        !plan.frequency_count ||
        plan.frequency_count < 1 ||
        (unit !== "hour" && unit !== "day" && unit !== "month") ||
        !validTimes(times, 1, 1)
      ) {
        return null;
      }
      draft.frequencyMode = "advanced";
      draft.advancedKind = "interval";
      draft.interval = { unit, value: value! };
      draft.times = times;
      break;
    }
    default:
      return null;
  }

  const weekendDays = [...(plan.weekend_days ?? [])].map(String);
  const weekendTimes = [...(plan.weekend_time_of_day ?? [])]
    .map(timeOnly)
    .sort();
  if (weekendDays.length > 0 || weekendTimes.length > 0) {
    if (
      weekendDays.length < 1 ||
      weekendDays.some((d) => !/^[1-7]$/.test(d)) ||
      !validTimes(weekendTimes, 1, 10) ||
      plan.plan_type === "interval" ||
      plan.plan_type === "as_needed"
    ) {
      return null;
    }
    draft.weekendOverride = {
      enabled: true,
      days: weekendDays,
      timesCount: weekendTimes.length,
    };
    draft.weekendTimes = weekendTimes;
  }

  if (inventory) {
    draft.inventory = {
      enabled: true,
      currentQuantity: inventory.initial_count,
      lowStockThreshold: inventory.refill_threshold,
    };
  }
  return draft;
}

function mapServerInventoryEvent(
  event: MedicationInventoryEventResponse,
): LocalMedicationInventoryEvent {
  return {
    clientEventId: event.client_event_id ?? event.event_id,
    serverEventId: event.event_id,
    type: event.event_type,
    deltaCount: event.quantity_delta,
    beforeCount: event.resulting_remaining_count - event.quantity_delta,
    afterCount: event.resulting_remaining_count,
    quantityAdded:
      event.event_type === "package_added" ? event.quantity_delta : undefined,
    targetRemainingCount:
      event.event_type === "manual_adjustment"
        ? event.resulting_remaining_count
        : undefined,
    reason: event.note ?? undefined,
    occurredAt: event.created_at,
    syncStatus: "synced",
  };
}

function inventoryStateFromServer(
  inventory: MedicationInventoryResponse,
  events: MedicationInventoryEventResponse[],
): LocalMedicationInventoryState {
  return {
    baselineInitialCount: inventory.initial_count,
    baselineRemainingCount: inventory.remaining_count,
    initialCount: inventory.initial_count,
    remainingCount: inventory.remaining_count,
    refillThreshold: inventory.refill_threshold,
    refillReminderEnabled: inventory.refill_reminder_enabled ?? true,
    serverInventoryId: inventory.inventory_id,
    serverUpdatedAt: inventory.updated_at,
    serverBaselineCreated: true,
    settingsDirty: false,
    // Server list is newest-first; the local ledger is chronological.
    events: [...events].reverse().map(mapServerInventoryEvent),
  };
}

async function fetchInventoryBundle(
  api: MedicationAdoptionApi,
  patientId: string | undefined,
  patientMedicationId: string,
): Promise<{
  inventory: MedicationInventoryResponse | null;
  events: MedicationInventoryEventResponse[];
}> {
  try {
    const inventory = await api.getMedicationInventory(
      patientId,
      patientMedicationId,
    );
    const events = await api
      .listMedicationInventoryEvents(patientId, patientMedicationId, 20)
      .catch(() => []);
    return { inventory, events };
  } catch (error) {
    if (isNotFound(error)) return { inventory: null, events: [] };
    throw error;
  }
}

export type MedicationAdoptionOutcome =
  | { status: "adopted"; record: LocalMedicationReminderRecord }
  | { status: "already_adopted"; record: LocalMedicationReminderRecord }
  | { status: "no_plan" }
  | { status: "multiple_plans"; count: number }
  | { status: "unsupported_plan" };

/**
 * Adopt one server medication into the local-first record model and persist
 * it durably. Throws on transport failure so the caller can show a retry —
 * a half-adopted record is never written.
 */
export async function adoptServerMedication(input: {
  pm: PatientMedicationResponse;
  patientId?: string;
  ownerUserId: string;
  recipient: { name: string; isSelf: boolean };
  api?: MedicationAdoptionApi;
}): Promise<MedicationAdoptionOutcome> {
  const api = input.api ?? defaultMedicationAdoptionApi();
  const store = useLocalMedicationReminderStore.getState();
  await store.hydrate();
  const existing = store.records.find(
    (record) =>
      record.ownerUserId === input.ownerUserId &&
      record.server.patientMedicationId === input.pm.patient_medication_id,
  );
  if (existing) return { status: "already_adopted", record: existing };

  const plans = await api.listMedicationPlans(input.patientId);
  const matching = plans.filter(
    (plan) =>
      plan.patient_medication_id === input.pm.patient_medication_id,
  );
  if (matching.length === 0) return { status: "no_plan" };
  if (matching.length > 1) {
    return { status: "multiple_plans", count: matching.length };
  }
  const plan = matching[0];

  const { inventory, events } = await fetchInventoryBundle(
    api,
    input.patientId,
    input.pm.patient_medication_id,
  );

  const draft = buildDraftFromServerMedication(
    input.pm,
    plan,
    input.recipient,
    inventory,
  );
  if (!draft) return { status: "unsupported_plan" };

  const schedule = buildSchedulePayload(draft);
  if (!schedule) return { status: "unsupported_plan" };
  const preview = await api.previewMedicationSchedule(
    input.patientId,
    schedule,
  );
  const timezone = preview.timezone;
  if (!timezone) return { status: "unsupported_plan" };

  const patientMedicationClientId = input.pm.client_id ?? newLocalUuid();
  const planClientId = plan.client_id ?? newLocalUuid();
  const built = buildLocalMedicationReminderRecord({
    draft,
    ownerUserId: input.ownerUserId,
    subjectPatientId: input.pm.patient_id,
    timezone,
    ids: { patientMedicationClientId, planClientId },
  });

  const withManagement: LocalMedicationReminderRecord = {
    ...built,
    submission: {
      ...built.submission,
      patientId: input.pm.patient_id,
      patientMedication: {
        ...built.submission.patientMedication,
        intake_advice: input.pm.intake_advice ?? null,
        appearance_icon: input.pm.appearance_icon ?? null,
        appearance_color: input.pm.appearance_color ?? null,
        critical_reminder_enabled:
          input.pm.critical_reminder_enabled ?? false,
      },
    },
    server: {
      patientMedicationId: input.pm.patient_medication_id,
      planId: plan.plan_id,
      inventoryId: inventory?.inventory_id,
    },
    syncState: "synced",
    syncedRevision: built.revision,
    patientMedicationSyncedRevision: built.revision,
    planSyncedRevision: built.revision,
    inventorySyncedRevision: built.revision,
    serverPlanUpdatedAt: plan.updated_at,
    lastSyncedScheduleSignature: medicationScheduleSignature(
      built.submission.schedule,
    ),
  };
  const management = {
    ...getLocalMedicationManagement(withManagement),
    intakeAdvice: input.pm.intake_advice ?? null,
    appearanceIcon: input.pm.appearance_icon ?? null,
    appearanceColor: input.pm.appearance_color ?? null,
    criticalReminderEnabled: input.pm.critical_reminder_enabled ?? false,
    inventory: inventory
      ? inventoryStateFromServer(inventory, events)
      : undefined,
    serverPatientMedicationUpdatedAt: input.pm.updated_at,
    serverMedicationPlanUpdatedAt: plan.updated_at,
  };
  const record: LocalMedicationReminderRecord = {
    ...withManagement,
    management: {
      ...management,
      syncedPatientMedicationSignature: patientMedicationManagementSignature(
        withManagement,
        management,
      ),
      syncedMedicationPlanSignature:
        medicationPlanManagementSignature(withManagement),
    },
  };

  const saved = await store.createRecord(record);
  return { status: "adopted", record: saved };
}

export type MedicationRefreshOutcome =
  | "refreshed"
  | "unchanged"
  | "skipped_dirty"
  | "skipped_unsupported"
  | "skipped_missing_server";

/**
 * Re-read server truth into a clean synced local record. Any pending local
 * work (management edits, unsynced revision, dose actions) makes this a
 * no-op — refresh must never clobber what this device has not yet sent.
 */
export async function refreshLocalMedicationFromServer(
  localId: string,
  api: MedicationAdoptionApi = defaultMedicationAdoptionApi(),
): Promise<MedicationRefreshOutcome> {
  const store = useLocalMedicationReminderStore.getState();
  await store.hydrate();
  const record = store.records.find((r) => r.localId === localId);
  if (!record) return "skipped_missing_server";
  const patientMedicationId = record.server.patientMedicationId;
  const planId = record.server.planId;
  if (!patientMedicationId || !planId) return "skipped_missing_server";
  if (
    record.syncState !== "synced" ||
    record.syncedRevision < record.revision ||
    hasPendingManagementWork(record) ||
    Object.values(record.occurrenceActions).some(
      (action) =>
        action.syncState === "pending" || action.syncState === "unmatched",
    )
  ) {
    return "skipped_dirty";
  }

  const pm = await api.getPatientMedication(
    record.submission.patientId,
    patientMedicationId,
  );
  const plans = await api.listMedicationPlans(record.submission.patientId);
  const plan = plans.find((candidate) => candidate.plan_id === planId);
  if (!plan) return "skipped_missing_server";
  const { inventory, events } = await fetchInventoryBundle(
    api,
    record.submission.patientId,
    patientMedicationId,
  );

  const draft = buildDraftFromServerMedication(
    pm,
    plan,
    { name: record.recipientName, isSelf: record.isSelfRecipient },
    inventory,
  );
  if (!draft) return "skipped_unsupported";
  // Per-unit values are device-side editing preferences, not a server plan.
  // Keep inactive units across clean refreshes, while the server's current
  // interval remains authoritative if it changed on another device.
  draft.intervalValues = {
    ...record.draft.intervalValues,
    ...(draft.interval ? { [draft.interval.unit]: draft.interval.value } : {}),
  };
  const submission = buildMedicationWizardSubmission(draft, {
    patientMedicationClientId: record.patientMedicationClientId,
    planClientId: record.planClientId,
  });
  if (!submission) return "skipped_unsupported";

  const nextSubmission: LocalMedicationReminderRecord["submission"] = {
    ...submission,
    patientId: record.submission.patientId,
    patientMedication: {
      ...submission.patientMedication,
      intake_advice: pm.intake_advice ?? null,
      appearance_icon: pm.appearance_icon ?? null,
      appearance_color: pm.appearance_color ?? null,
      critical_reminder_enabled: pm.critical_reminder_enabled ?? false,
    },
  };
  const now = new Date();
  const candidate: LocalMedicationReminderRecord = {
    ...record,
    draft,
    submission: nextSubmission,
  };
  const baseManagement = managementAfterScheduleEdit(
    record,
    nextSubmission.schedule,
    now,
  );
  const nextManagement = {
    ...baseManagement,
    intakeAdvice: pm.intake_advice ?? null,
    appearanceIcon: pm.appearance_icon ?? null,
    appearanceColor: pm.appearance_color ?? null,
    criticalReminderEnabled: pm.critical_reminder_enabled ?? false,
    inventory: inventory
      ? inventoryStateFromServer(inventory, events)
      : undefined,
    serverPatientMedicationUpdatedAt: pm.updated_at,
    serverMedicationPlanUpdatedAt: plan.updated_at,
  };
  const nextRecord: LocalMedicationReminderRecord = {
    ...candidate,
    medicationName: draft.medication?.medicationName ?? record.medicationName,
    genericName: draft.medication?.genericName ?? record.genericName,
    server: {
      ...record.server,
      inventoryId: inventory?.inventory_id ?? record.server.inventoryId,
    },
    serverPlanUpdatedAt: plan.updated_at,
    lastSyncedScheduleSignature: medicationScheduleSignature(
      nextSubmission.schedule,
    ),
    management: {
      ...nextManagement,
      syncedPatientMedicationSignature: patientMedicationManagementSignature(
        candidate,
        nextManagement,
      ),
      syncedMedicationPlanSignature:
        medicationPlanManagementSignature(candidate),
    },
  };

  const unchanged =
    JSON.stringify({
      d: record.draft,
      s: record.submission,
      m: getLocalMedicationManagement(record),
    }) ===
    JSON.stringify({
      d: nextRecord.draft,
      s: nextRecord.submission,
      m: nextRecord.management,
    });
  if (unchanged) return "unchanged";

  let applied = false;
  await store.updateRecord(localId, (current) => {
    // Re-check inside the serialized mutation: local work created while the
    // network reads were in flight must win over this refresh.
    if (
      current.revision !== record.revision ||
      hasPendingManagementWork(current)
    ) {
      return current;
    }
    applied = true;
    return { ...nextRecord, updatedAt: now.toISOString() };
  });
  return applied ? "refreshed" : "skipped_dirty";
}
