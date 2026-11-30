/**
 * Pure helpers for the medication-management extension of the existing
 * durable local reminder record.
 *
 * This module deliberately does not create a second store, queue or dose
 * model. Management state travels with the same schema-v1 record that
 * already owns the wizard draft, backend submission, occurrence actions,
 * sync revisions and notification state.
 */
import type {
  CreatePatientMedicationPayload,
  MedicationSchedulePreviewRequest,
} from "../engine/medicationPlanMapper";
import type {
  LocalMedicationInventoryEvent,
  LocalMedicationInventoryState,
  LocalMedicationManagement,
  LocalMedicationReminderRecord,
} from "./localMedicationReminder.types";

function canonicalValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalValue);
  if (!value || typeof value !== "object") return value;
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(source).sort()) {
    const next = source[key];
    if (next !== undefined) out[key] = canonicalValue(next);
  }
  return out;
}

export function canonicalMedicationSignature(value: unknown): string {
  return JSON.stringify(canonicalValue(value));
}

export function buildManagedPatientMedicationPayload(
  record: LocalMedicationReminderRecord,
  management: LocalMedicationManagement = getLocalMedicationManagement(record),
): CreatePatientMedicationPayload {
  return {
    ...record.submission.patientMedication,
    intake_advice: management.intakeAdvice,
    appearance_icon: management.appearanceIcon ?? null,
    appearance_color: management.appearanceColor ?? null,
    critical_reminder_enabled: management.criticalReminderEnabled,
  };
}

export function patientMedicationManagementSignature(
  record: LocalMedicationReminderRecord,
  management: LocalMedicationManagement = getLocalMedicationManagement(record),
): string {
  return canonicalMedicationSignature(
    buildManagedPatientMedicationPayload(record, management),
  );
}

export function medicationPlanManagementSignature(
  record: LocalMedicationReminderRecord,
): string {
  return canonicalMedicationSignature(record.submission.schedule);
}

function deriveInventory(
  record: LocalMedicationReminderRecord,
): LocalMedicationInventoryState | undefined {
  const inventory = record.submission?.inventory;
  if (!inventory) return undefined;
  return {
    baselineInitialCount: inventory.initial_count,
    baselineRemainingCount: inventory.remaining_count,
    initialCount: inventory.initial_count,
    remainingCount: inventory.remaining_count,
    refillThreshold: inventory.refill_threshold,
    refillReminderEnabled: inventory.refill_reminder_enabled ?? true,
    serverInventoryId: record.server?.inventoryId,
    serverBaselineCreated:
      Boolean(record.server?.inventoryId) ||
      (record.inventorySyncedRevision ?? 0) > 0,
    settingsDirty: false,
    events: [],
  };
}

/**
 * Read management state without mutating the stored record. Old records
 * derive safe defaults; fully synced old records also derive their synced
 * signatures so opening the new UI cannot manufacture a spurious PATCH.
 */
function normalizeLegacyMedicationSignature(signature?: string): string | undefined {
  if (!signature) return signature;
  try {
    const payload: unknown = JSON.parse(signature);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) return signature;
    const value = payload as Record<string, unknown>;
    return canonicalMedicationSignature({ appearance_icon: null, appearance_color: null, ...value });
  } catch {
    return signature;
  }
}

export function getLocalMedicationManagement(
  record: LocalMedicationReminderRecord,
): LocalMedicationManagement {
  const existing = record.management;
  const inventory = existing?.inventory ?? deriveInventory(record);
  const base: LocalMedicationManagement = {
    // Explicit null means the user cleared the setting. Only a missing
    // legacy property should fall back to the older submission snapshot.
    intakeAdvice:
      existing && Object.prototype.hasOwnProperty.call(existing, "intakeAdvice")
        ? existing.intakeAdvice ?? null
        : record.submission?.patientMedication?.intake_advice ?? null,
    appearanceIcon:
      existing && Object.prototype.hasOwnProperty.call(existing, "appearanceIcon")
        ? existing.appearanceIcon ?? null
        : record.submission?.patientMedication?.appearance_icon ?? null,
    appearanceColor:
      existing && Object.prototype.hasOwnProperty.call(existing, "appearanceColor")
        ? existing.appearanceColor ?? null
        : record.submission?.patientMedication?.appearance_color ?? null,
    criticalReminderEnabled:
      existing?.criticalReminderEnabled ??
      record.submission?.patientMedication?.critical_reminder_enabled ??
      false,
    previousCriticalReminderEnabled:
      existing?.previousCriticalReminderEnabled,
    notificationEffectiveFrom: existing?.notificationEffectiveFrom,
    inventory,
    scheduleHistory: existing?.scheduleHistory,
    scheduleEffectiveFrom: existing?.scheduleEffectiveFrom,
    serverPatientMedicationUpdatedAt:
      existing?.serverPatientMedicationUpdatedAt,
    serverMedicationPlanUpdatedAt:
      existing?.serverMedicationPlanUpdatedAt ?? record.serverPlanUpdatedAt,
    syncedPatientMedicationSignature:
      normalizeLegacyMedicationSignature(existing?.syncedPatientMedicationSignature),
    syncedMedicationPlanSignature: existing?.syncedMedicationPlanSignature,
  };

  const knownSynced =
    record.syncedRevision >= record.revision &&
    Boolean(record.server?.patientMedicationId) &&
    Boolean(record.server?.planId);
  if (knownSynced) {
    base.syncedPatientMedicationSignature ??=
      canonicalMedicationSignature(
        buildManagedPatientMedicationPayload(record, base),
      );
    base.syncedMedicationPlanSignature ??= medicationPlanManagementSignature(record);
  }
  return base;
}

export function hasPendingManagementWork(
  record: LocalMedicationReminderRecord,
): boolean {
  const management = getLocalMedicationManagement(record);
  if (
    management.syncedPatientMedicationSignature !==
    patientMedicationManagementSignature(record, management)
  ) {
    return true;
  }
  if (
    management.syncedMedicationPlanSignature !==
    medicationPlanManagementSignature(record)
  ) {
    return true;
  }
  const inventory = management.inventory;
  if (!inventory) return false;
  return (
    !inventory.serverBaselineCreated ||
    inventory.settingsDirty ||
    inventory.events.some(
      (event) =>
        event.syncStatus === "pending" && event.type !== "initial_setup",
    )
  );
}

export function canCorrectLocalRecipient(
  record: LocalMedicationReminderRecord,
): boolean {
  return (
    !record.server.patientMedicationId &&
    !record.server.planId &&
    record.syncedRevision === 0 &&
    record.syncState !== "syncing" &&
    !record.lastSyncAttemptAt &&
    record.syncAttemptCount === 0
  );
}

export function scheduleVersionsForRecord(
  record: LocalMedicationReminderRecord,
): {
  schedule: MedicationSchedulePreviewRequest;
  effectiveFrom?: string;
}[] {
  const management = getLocalMedicationManagement(record);
  return [
    ...(management.scheduleHistory ?? []),
    {
      schedule: record.submission.schedule,
      effectiveFrom: management.scheduleEffectiveFrom,
    },
  ];
}

/** Append the outgoing schedule version before draft/submission replacement. */
export function managementAfterScheduleEdit(
  record: LocalMedicationReminderRecord,
  nextSchedule: MedicationSchedulePreviewRequest,
  now: Date,
): LocalMedicationManagement {
  const management = getLocalMedicationManagement(record);
  if (
    canonicalMedicationSignature(record.submission.schedule) ===
    canonicalMedicationSignature(nextSchedule)
  ) {
    return management;
  }
  return {
    ...management,
    scheduleHistory: [
      ...(management.scheduleHistory ?? []),
      {
        schedule: record.submission.schedule,
        effectiveFrom: management.scheduleEffectiveFrom,
      },
    ],
    scheduleEffectiveFrom: now.toISOString(),
  };
}

export function criticalReminderEnabledAt(
  record: LocalMedicationReminderRecord,
  scheduledFor: Date,
): boolean {
  const management = getLocalMedicationManagement(record);
  if (
    management.notificationEffectiveFrom &&
    management.previousCriticalReminderEnabled !== undefined &&
    scheduledFor.getTime() <=
      new Date(management.notificationEffectiveFrom).getTime()
  ) {
    return management.previousCriticalReminderEnabled;
  }
  return management.criticalReminderEnabled;
}

function assertIntegerInRange(value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError("inventory_count_out_of_range");
  }
}

export function setupLocalInventory(
  record: LocalMedicationReminderRecord,
  input: {
    initialCount: number;
    refillThreshold: number;
    refillReminderEnabled: boolean;
    clientEventId: string;
    now?: Date;
  },
): LocalMedicationReminderRecord {
  // Zero is a real stock state (tracking may start while out of stock)
  // and the refill threshold is a warning level that may exceed the
  // stock registered so far — both mirror the backend contract.
  assertIntegerInRange(input.initialCount, 0, 100000);
  assertIntegerInRange(input.refillThreshold, 0, 100000);
  const management = getLocalMedicationManagement(record);
  if (management.inventory) throw new RangeError("inventory_already_exists");
  const occurredAt = (input.now ?? new Date()).toISOString();
  // A zero opening balance has no ledger event: the backend forbids
  // zero-delta events, and "+0" would add noise to the history.
  const event: LocalMedicationInventoryEvent | null =
    input.initialCount > 0
      ? {
          clientEventId: input.clientEventId,
          type: "initial_setup",
          deltaCount: input.initialCount,
          beforeCount: 0,
          afterCount: input.initialCount,
          occurredAt,
          syncStatus: "pending",
        }
      : null;
  return {
    ...record,
    management: {
      ...management,
      inventory: {
        baselineInitialCount: input.initialCount,
        baselineRemainingCount: input.initialCount,
        initialCount: input.initialCount,
        remainingCount: input.initialCount,
        refillThreshold: input.refillThreshold,
        refillReminderEnabled: input.refillReminderEnabled,
        serverBaselineCreated: false,
        settingsDirty: false,
        events: event ? [event] : [],
      },
    },
  };
}

export function applyLocalPackageAdded(
  record: LocalMedicationReminderRecord,
  input: {
    /** Whole units the user counted in the new package(s). */
    quantityAdded: number;
    clientEventId: string;
    reason?: string;
    now?: Date;
  },
): LocalMedicationReminderRecord {
  assertIntegerInRange(input.quantityAdded, 1, 100000);
  const management = getLocalMedicationManagement(record);
  const inventory = management.inventory;
  if (!inventory) throw new RangeError("inventory_not_configured");
  const event: LocalMedicationInventoryEvent = {
    clientEventId: input.clientEventId,
    type: "package_added",
    deltaCount: input.quantityAdded,
    beforeCount: inventory.remainingCount,
    afterCount: inventory.remainingCount + input.quantityAdded,
    quantityAdded: input.quantityAdded,
    reason: input.reason?.trim() || undefined,
    occurredAt: (input.now ?? new Date()).toISOString(),
    syncStatus: "pending",
  };
  return {
    ...record,
    management: {
      ...management,
      inventory: {
        ...inventory,
        initialCount: inventory.initialCount + input.quantityAdded,
        remainingCount: event.afterCount,
        events: [...inventory.events, event],
      },
    },
  };
}

export function applyLocalInventoryCorrection(
  record: LocalMedicationReminderRecord,
  input: {
    targetRemainingCount: number;
    clientEventId: string;
    reason?: string;
    now?: Date;
  },
): LocalMedicationReminderRecord {
  assertIntegerInRange(input.targetRemainingCount, 0, 100000);
  const management = getLocalMedicationManagement(record);
  const inventory = management.inventory;
  if (!inventory) throw new RangeError("inventory_not_configured");
  if (input.targetRemainingCount === inventory.remainingCount) {
    // The backend ledger forbids zero-delta events; a no-op "correction"
    // must be stopped here instead of becoming a permanent sync failure.
    throw new RangeError("inventory_correction_no_change");
  }
  const event: LocalMedicationInventoryEvent = {
    clientEventId: input.clientEventId,
    type: "manual_adjustment",
    deltaCount: input.targetRemainingCount - inventory.remainingCount,
    beforeCount: inventory.remainingCount,
    afterCount: input.targetRemainingCount,
    targetRemainingCount: input.targetRemainingCount,
    expectedRemainingCount: inventory.remainingCount,
    reason: input.reason?.trim() || undefined,
    occurredAt: (input.now ?? new Date()).toISOString(),
    syncStatus: "pending",
  };
  return {
    ...record,
    management: {
      ...management,
      inventory: {
        ...inventory,
        // Mirrors the backend invariant remaining <= initial. The event
        // itself remains the traceable explanation for the change.
        initialCount: Math.max(
          inventory.initialCount,
          input.targetRemainingCount,
        ),
        remainingCount: input.targetRemainingCount,
        events: [...inventory.events, event],
      },
    },
  };
}

export function applyLocalInventorySettings(
  record: LocalMedicationReminderRecord,
  input: { refillThreshold: number; refillReminderEnabled: boolean },
): LocalMedicationReminderRecord {
  const management = getLocalMedicationManagement(record);
  const inventory = management.inventory;
  if (!inventory) throw new RangeError("inventory_not_configured");
  assertIntegerInRange(input.refillThreshold, 0, 100000);
  return {
    ...record,
    management: {
      ...management,
      inventory: {
        ...inventory,
        refillThreshold: input.refillThreshold,
        refillReminderEnabled: input.refillReminderEnabled,
        // Before baseline creation these desired values travel with the
        // baseline POST; after creation they need the settings endpoint.
        settingsDirty: inventory.serverBaselineCreated,
      },
    },
  };
}

export function parseDoseQuantity(doseString?: string | number | null): number {
  if (typeof doseString === "number") {
    return Number.isFinite(doseString) && doseString > 0 ? doseString : 1;
  }
  if (!doseString || typeof doseString !== "string") {
    return 1;
  }
  // Convert Persian/Arabic digits to Latin
  const normalized = doseString
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));

  const match = normalized.match(/(\d+(\.\d+)?)/);
  if (match) {
    const parsed = parseFloat(match[1]);
    if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed);
  }
  return 1;
}

export function applyLocalInventoryConsumption(
  record: LocalMedicationReminderRecord,
  input: {
    quantity: number;
    clientEventId: string;
    reason?: string;
    now?: Date;
  },
): LocalMedicationReminderRecord {
  const management = getLocalMedicationManagement(record);
  const inventory = management.inventory;
  if (!inventory) return record; // No-op if inventory is not configured

  const qty = Math.max(1, Math.round(input.quantity));
  const newRemaining = Math.max(0, inventory.remainingCount - qty);
  const delta = newRemaining - inventory.remainingCount;

  if (delta === 0) return record;

  const event: LocalMedicationInventoryEvent = {
    clientEventId: input.clientEventId,
    type: "consumption",
    deltaCount: delta,
    beforeCount: inventory.remainingCount,
    afterCount: newRemaining,
    reason: input.reason?.trim() || "مصرف دارو",
    occurredAt: (input.now ?? new Date()).toISOString(),
    syncStatus: "pending",
  };

  return {
    ...record,
    management: {
      ...management,
      inventory: {
        ...inventory,
        remainingCount: newRemaining,
        events: [...inventory.events, event],
      },
    },
  };
}

export function revertLocalInventoryConsumption(
  record: LocalMedicationReminderRecord,
  input: {
    quantity: number;
    clientEventId: string;
    reason?: string;
    now?: Date;
  },
): LocalMedicationReminderRecord {
  const management = getLocalMedicationManagement(record);
  const inventory = management.inventory;
  if (!inventory) return record; // No-op if inventory is not configured

  const qty = Math.max(1, Math.round(input.quantity));
  const newRemaining = Math.min(
    inventory.initialCount,
    inventory.remainingCount + qty,
  );
  const delta = newRemaining - inventory.remainingCount;

  if (delta === 0) return record;

  const event: LocalMedicationInventoryEvent = {
    clientEventId: input.clientEventId,
    type: "manual_adjustment",
    deltaCount: delta,
    beforeCount: inventory.remainingCount,
    afterCount: newRemaining,
    reason: input.reason?.trim() || "لغو ثبت مصرف دارو",
    occurredAt: (input.now ?? new Date()).toISOString(),
    syncStatus: "pending",
  };

  return {
    ...record,
    management: {
      ...management,
      inventory: {
        ...inventory,
        remainingCount: newRemaining,
        events: [...inventory.events, event],
      },
    },
  };
}
