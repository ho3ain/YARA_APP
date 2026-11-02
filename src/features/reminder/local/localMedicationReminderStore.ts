/**
 * Durable local-first medication reminder store.
 *
 * Storage architecture decision (from the actual codebase, not a new stack):
 * the app has no local database. Durable state already lives in
 * expo-secure-store (the offline queue) and AsyncStorage (settings/drafts).
 * These records are health data, so they follow the offline queue into
 * SecureStore — one key per record plus a small index key, which keeps each
 * stored value small and lets every mutation be awaited individually.
 *
 * The rule that makes "saved on this device" an honest sentence: every
 * mutating action writes to storage FIRST and only updates the in-memory
 * state after the write resolves. A persistence failure throws and leaves
 * both the previous record and the previous UI state intact.
 */
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

import { buildMedicationWizardSubmission } from "../engine/medicationWizardSubmit";
import type { MedicationWizardDraft } from "../types/medicationWizard.types";
import {
  buildManagedPatientMedicationPayload,
  getLocalMedicationManagement,
  managementAfterScheduleEdit,
} from "./localMedicationManagement";
import type {
  LocalMedicationReminderRecord,
  LocalOccurrenceAction,
} from "./localMedicationReminder.types";

export const LOCAL_REMINDER_INDEX_KEY =
  "salamat.local_medication_reminders.index.v1";
const LOCAL_REMINDER_RECORD_PREFIX =
  "salamat.local_medication_reminder.v1.";

export interface LocalReminderStorage {
  getItemAsync: (key: string) => Promise<string | null>;
  setItemAsync: (key: string, value: string) => Promise<void>;
  deleteItemAsync: (key: string) => Promise<void>;
}

let storage: LocalReminderStorage = SecureStore;

/** Test seam: swap the durable backend (production always SecureStore). */
export function setLocalMedicationReminderStorageForTests(
  next: LocalReminderStorage | null,
): void {
  storage = next ?? SecureStore;
}

function recordKey(localId: string): string {
  return `${LOCAL_REMINDER_RECORD_PREFIX}${localId}`;
}

function isRecord(value: unknown): value is LocalMedicationReminderRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<LocalMedicationReminderRecord>;
  return (
    record.schemaVersion === 1 &&
    typeof record.localId === "string" &&
    typeof record.ownerUserId === "string" &&
    typeof record.timezone === "string" &&
    !!record.submission &&
    !!record.draft &&
    typeof record.revision === "number"
  );
}

async function readIndex(): Promise<string[]> {
  const raw = await storage.getItemAsync(LOCAL_REMINDER_INDEX_KEY);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  return Array.isArray(parsed)
    ? parsed.filter((item): item is string => typeof item === "string")
    : [];
}

async function loadAllRecords(): Promise<LocalMedicationReminderRecord[]> {
  const ids = await readIndex();
  const records: LocalMedicationReminderRecord[] = [];
  for (const id of ids) {
    const raw = await storage.getItemAsync(recordKey(id));
    if (!raw) continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      // A corrupt or future-version record is skipped, never guessed at and
      // never allowed to crash the whole local reminder surface.
      if (isRecord(parsed)) records.push(parsed);
    } catch {
      // Skip the unreadable record; the rest of the store still loads.
    }
  }
  return records;
}

async function persistRecord(
  record: LocalMedicationReminderRecord,
): Promise<void> {
  await storage.setItemAsync(recordKey(record.localId), JSON.stringify(record));
  const ids = await readIndex();
  if (!ids.includes(record.localId)) {
    await storage.setItemAsync(
      LOCAL_REMINDER_INDEX_KEY,
      JSON.stringify([...ids, record.localId]),
    );
  }
}

/** Cryptographically random UUID v4 (throws rather than minting a weak id). */
export function newLocalUuid(): string {
  const cryptoObject = globalThis.crypto as Crypto | undefined;
  if (cryptoObject && typeof cryptoObject.randomUUID === "function") {
    return cryptoObject.randomUUID();
  }
  if (cryptoObject && typeof cryptoObject.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    cryptoObject.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  throw new Error("secure random source unavailable for local reminder ids");
}

export interface CreateLocalMedicationReminderInput {
  draft: MedicationWizardDraft;
  ownerUserId: string;
  subjectPatientId?: string;
  timezone: string;
  now?: Date;
  ids?: {
    localId?: string;
    patientMedicationClientId?: string;
    planClientId?: string;
  };
}

/** Build (but do not persist) a revision-1 local reminder from a wizard draft. */
export function buildLocalMedicationReminderRecord(
  input: CreateLocalMedicationReminderInput,
): LocalMedicationReminderRecord {
  const localId = input.ids?.localId ?? newLocalUuid();
  const patientMedicationClientId =
    input.ids?.patientMedicationClientId ?? newLocalUuid();
  const planClientId = input.ids?.planClientId ?? newLocalUuid();
  const submission = buildMedicationWizardSubmission(input.draft, {
    patientMedicationClientId,
    planClientId,
  });
  if (!submission) {
    throw new Error("wizard draft is not a complete medication submission");
  }
  const timestamp = (input.now ?? new Date()).toISOString();
  return {
    schemaVersion: 1,
    localId,
    ownerUserId: input.ownerUserId,
    subjectPatientId:
      input.subjectPatientId ?? input.draft.recipient?.patientId,
    recipientName: input.draft.recipient?.name ?? "",
    isSelfRecipient: input.draft.recipient?.isSelf ?? true,
    medicationName: input.draft.medication?.medicationName ?? "",
    genericName: input.draft.medication?.genericName ?? null,
    draft: input.draft,
    submission,
    timezone: input.timezone,
    activeState: "active",
    syncState: "pending",
    revision: 1,
    syncedRevision: 0,
    patientMedicationSyncedRevision: 0,
    planSyncedRevision: 0,
    inventorySyncedRevision: 0,
    attemptKey: `med-wizard-${localId}`,
    patientMedicationClientId,
    planClientId,
    server: {},
    syncAttemptCount: 0,
    notificationState: "not_attempted",
    occurrenceActions: {},
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

interface LocalMedicationReminderState {
  records: LocalMedicationReminderRecord[];
  hydrated: boolean;
  hydrateError: string | null;
  hydrate: () => Promise<void>;
  createRecord: (
    record: LocalMedicationReminderRecord,
  ) => Promise<LocalMedicationReminderRecord>;
  updateRecord: (
    localId: string,
    updater: (
      current: LocalMedicationReminderRecord,
    ) => LocalMedicationReminderRecord,
  ) => Promise<LocalMedicationReminderRecord | null>;
  applyEditedDraft: (
    localId: string,
    draft: MedicationWizardDraft,
  ) => Promise<LocalMedicationReminderRecord | null>;
  applyManagementUpdate: (
    localId: string,
    updater: (
      current: LocalMedicationReminderRecord,
    ) => LocalMedicationReminderRecord,
  ) => Promise<LocalMedicationReminderRecord | null>;
  cancelRecord: (
    localId: string,
  ) => Promise<LocalMedicationReminderRecord | null>;
  setOccurrenceAction: (
    localId: string,
    dueAtIso: string,
    action: LocalOccurrenceAction,
  ) => Promise<LocalMedicationReminderRecord | null>;
  /** Test/dev reset of the in-memory view only; storage is untouched. */
  resetInMemoryForTests: () => void;
}

let hydratePromise: Promise<void> | null = null;
let mutationChain: Promise<unknown> = Promise.resolve();

function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = mutationChain.then(operation, operation);
  mutationChain = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function submissionForManagement(
  record: LocalMedicationReminderRecord,
): LocalMedicationReminderRecord["submission"] {
  const management = getLocalMedicationManagement(record);
  return {
    ...record.submission,
    patientMedication: buildManagedPatientMedicationPayload(
      record,
      management,
    ),
    inventory: management.inventory
      ? {
          initial_count: management.inventory.baselineInitialCount,
          remaining_count: management.inventory.baselineRemainingCount,
          refill_threshold: management.inventory.refillThreshold,
          refill_reminder_enabled: management.inventory.refillReminderEnabled,
        }
      : record.submission.inventory,
  };
}

export const useLocalMedicationReminderStore =
  create<LocalMedicationReminderState>((set, get) => ({
    records: [],
    hydrated: false,
    hydrateError: null,

    hydrate: async () => {
      if (get().hydrated) return;
      if (!hydratePromise) {
        hydratePromise = (async () => {
          try {
            const records = await loadAllRecords();
            set({ records, hydrated: true, hydrateError: null });
          } catch {
            set({
              hydrated: true,
              hydrateError: "local_reminder_storage_unavailable",
            });
          } finally {
            hydratePromise = null;
          }
        })();
      }
      await hydratePromise;
    },

    createRecord: async (record) => {
      // Never let a first mutation mark a partially empty in-memory view as
      // hydrated and thereby hide records already durable on the device.
      await get().hydrate();
      return serialize(async () => {
        // Durable first. If this throws, nothing was "saved" and the UI
        // state must not pretend otherwise.
        await persistRecord(record);
        set((state) => ({
          records: [
            ...state.records.filter((r) => r.localId !== record.localId),
            record,
          ],
          hydrated: true,
        }));
        return record;
      });
    },

    updateRecord: async (localId, updater) => {
      await get().hydrate();
      return serialize(async () => {
        const current = get().records.find((r) => r.localId === localId);
        if (!current) return null;
        const next = updater(current);
        await persistRecord(next);
        set((state) => ({
          records: state.records.map((r) => (r.localId === localId ? next : r)),
        }));
        return next;
      });
    },

    applyEditedDraft: async (localId, draft) => {
      const current = get().records.find((r) => r.localId === localId);
      if (!current) return null;
      const builtSubmission = buildMedicationWizardSubmission(draft, {
        patientMedicationClientId: current.patientMedicationClientId,
        planClientId: current.planClientId,
      });
      if (!builtSubmission) return null;
      return get().updateRecord(localId, (record) => {
        // A schedule edit is never a recipient transfer. The information
        // screen owns that operation, so an older open wizard must not move
        // a record back to its stale recipient (or bypass transfer guards).
        if (
          (draft.recipient?.patientId ?? null) !== (record.draft.recipient?.patientId ?? null) ||
          (draft.recipient?.isSelf ?? false) !== (record.draft.recipient?.isSelf ?? false)
        ) throw new Error("recipient_changed_during_edit");
        const now = new Date();
        let management = managementAfterScheduleEdit(
          record,
          builtSubmission.schedule,
          now,
        );
        const existingInventory = management.inventory;
        if (
          existingInventory &&
          draft.inventory.lowStockThresholdWasEdited === true &&
          draft.inventory.lowStockThresholdBaseline !== undefined &&
          existingInventory.refillThreshold !== draft.inventory.lowStockThresholdBaseline &&
          existingInventory.refillThreshold !== draft.inventory.lowStockThreshold
        ) throw new Error("inventory_changed_during_edit");
        if (
          existingInventory &&
          !existingInventory.serverBaselineCreated &&
          existingInventory.events.length === 0 &&
          builtSubmission.inventory
        ) {
          // Before a server baseline or any ledger event exists, the wizard
          // quantity is still the setup baseline, not a stock correction.
          management = {
            ...management,
            inventory: {
              ...existingInventory,
              baselineInitialCount: builtSubmission.inventory.initial_count,
              baselineRemainingCount:
                builtSubmission.inventory.remaining_count,
              initialCount: builtSubmission.inventory.initial_count,
              remainingCount: builtSubmission.inventory.remaining_count,
              refillThreshold: draft.inventory.lowStockThresholdWasEdited
                ? builtSubmission.inventory.refill_threshold
                : existingInventory.refillThreshold,
              // The wizard's switch is read-only when inventory is managed.
              refillReminderEnabled: existingInventory.refillReminderEnabled,
            },
          };
        } else if (
          existingInventory &&
          draft.inventory.enabled &&
          draft.inventory.lowStockThresholdWasEdited === true &&
          draft.inventory.lowStockThreshold !== existingInventory.refillThreshold
        ) {
          // The wizard's quantity is creation stock, never a current-stock
          // correction. Only its threshold can safely map to settings once
          // a managed inventory exists; quantity changes belong to the
          // traceable inventory editor.
          management = {
            ...management,
            inventory: {
              ...existingInventory,
              refillThreshold: draft.inventory.lowStockThreshold,
              settingsDirty: existingInventory.serverBaselineCreated,
            },
          };
        }
        const withManagement: LocalMedicationReminderRecord = {
          ...record,
          draft,
          submission: builtSubmission,
          management,
        };
        return {
          ...withManagement,
          submission: submissionForManagement(withManagement),
          subjectPatientId:
            draft.recipient?.patientId ?? record.subjectPatientId,
          medicationName:
            draft.medication?.medicationName ?? record.medicationName,
          genericName: draft.medication?.genericName ?? record.genericName,
          recipientName: draft.recipient?.name ?? record.recipientName,
          isSelfRecipient: draft.recipient?.isSelf ?? record.isSelfRecipient,
          activeState: "active",
          cancelledAt: undefined,
          revision: record.revision + 1,
          syncState: record.syncState === "conflict" ? "conflict" : "pending",
          syncAttemptCount: 0,
          nextRetryAt: undefined,
          updatedAt: now.toISOString(),
        };
      });
    },

    applyManagementUpdate: async (localId, updater) => {
      return get().updateRecord(localId, (record) => {
        const next = updater(record);
        const withManagement: LocalMedicationReminderRecord = {
          ...next,
          management: getLocalMedicationManagement(next),
        };
        return {
          ...withManagement,
          submission: submissionForManagement(withManagement),
          revision: record.revision + 1,
          syncState: record.syncState === "conflict" ? "conflict" : "pending",
          syncAttemptCount: 0,
          nextRetryAt: undefined,
          updatedAt: new Date().toISOString(),
        };
      });
    },

    cancelRecord: async (localId) => {
      return get().updateRecord(localId, (record) => {
        const now = new Date().toISOString();
        const neverReachedServer =
          record.syncAttemptCount === 0 &&
          !record.server.patientMedicationId &&
          !record.server.planId;
        return {
          ...record,
          activeState: "cancelled",
          cancelledAt: now,
          revision: record.revision + 1,
          // A record that provably never left the device needs no server
          // cancellation. Anything else stays pending until sync has
          // reconciled (a lost create response may exist server-side).
          syncState: neverReachedServer ? "local_only_cancelled" : "pending",
          syncedRevision: neverReachedServer
            ? record.revision + 1
            : record.syncedRevision,
          nextRetryAt: undefined,
          updatedAt: now,
        };
      });
    },

    setOccurrenceAction: async (localId, dueAtIso, action) => {
      return get().updateRecord(localId, (record) => ({
        ...record,
        occurrenceActions: {
          ...record.occurrenceActions,
          [dueAtIso]: action,
        },
        updatedAt: new Date().toISOString(),
      }));
    },

    resetInMemoryForTests: () =>
      set({ records: [], hydrated: false, hydrateError: null }),
  }));

/**
 * Records visible to one account (and optionally one health subject).
 * A record created for "self" without a resolved patient id still belongs
 * to its owner account's self subject.
 */
export function selectLocalMedicationReminders(
  records: LocalMedicationReminderRecord[],
  ownerUserId: string | null | undefined,
  subjectPatientId?: string | null,
): LocalMedicationReminderRecord[] {
  if (!ownerUserId) return [];
  return records.filter((record) => {
    if (record.ownerUserId !== ownerUserId) return false;
    if (!subjectPatientId) return true;
    if (record.subjectPatientId) return record.subjectPatientId === subjectPatientId;
    return record.isSelfRecipient;
  });
}
