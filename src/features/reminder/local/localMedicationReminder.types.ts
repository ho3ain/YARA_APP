/**
 * The durable local-first medication reminder record.
 *
 * One record is one logical wizard-created medication reminder. It exists
 * and is fully usable (Today, Treatment, local occurrences, local
 * notifications, edit/cancel) before the backend has ever seen it.
 *
 * Two independent state axes are deliberately kept apart:
 *   - `activeState`: whether the user wants this reminder to run;
 *   - `syncState`: whether the server copy is known to match revision N.
 * A reminder can be active + pending (normal offline use), cancelled +
 * pending (the server copy still has to be stopped), or active + synced.
 */
import type { MedicationSchedulePreviewRequest } from "../engine/medicationPlanMapper";
import type { MedicationWizardSubmission } from "../engine/medicationWizardSubmit";
import type { MedicationWizardDraft } from "../types/medicationWizard.types";

export type LocalReminderActiveState = "active" | "cancelled";

export type LocalReminderSyncState =
  | "pending"
  | "syncing"
  | "synced"
  | "retryable_failure"
  | "permanent_failure"
  | "conflict"
  | "local_only_cancelled";

export type LocalReminderSyncErrorKind =
  | "network"
  | "auth"
  | "validation"
  | "conflict"
  | "not_found"
  | "patient_profile_required"
  | "rate_limited"
  | "server"
  | "unknown";

export interface LocalReminderSyncError {
  kind: LocalReminderSyncErrorKind;
  /** Safe, classified Persian copy — never a raw backend message. */
  message: string;
  status?: number;
  code?: string;
  at: string;
}

export interface LocalReminderServerIds {
  patientMedicationId?: string;
  planId?: string;
  inventoryId?: string;
}

export type LocalOccurrenceActionStatus = "completed" | "skipped" | "edited";

export type LocalOccurrenceActionSyncState =
  | "pending"
  | "synced"
  | "conflict"
  | "unmatched";

export interface LocalOccurrenceAction {
  status: LocalOccurrenceActionStatus;
  actionedAt: string;
  overrideTime?: string;
  overrideDose?: string;
  note?: string;
  syncState: LocalOccurrenceActionSyncState;
  serverOccurrenceId?: string;
}

export type LocalNotificationState =
  | "not_attempted"
  | "scheduled"
  | "unavailable"
  | "permission_denied"
  | "failed";

export type LocalInventoryEventType =
  | "initial_setup"
  | "package_added"
  | "manual_adjustment"
  | "consumption";

export interface LocalMedicationInventoryEvent {
  clientEventId: string;
  serverEventId?: string;
  type: LocalInventoryEventType;
  deltaCount: number;
  beforeCount: number;
  afterCount: number;
  /** Whole units added by a package_added event (never a package-size guess). */
  quantityAdded?: number;
  targetRemainingCount?: number;
  expectedRemainingCount?: number;
  reason?: string;
  occurredAt: string;
  syncStatus: "pending" | "synced";
}

export interface LocalMedicationInventoryState {
  /** Immutable pre-server baseline; later events replay after creation. */
  baselineInitialCount: number;
  baselineRemainingCount: number;
  initialCount: number;
  remainingCount: number;
  refillThreshold: number;
  refillReminderEnabled: boolean;
  serverInventoryId?: string;
  serverUpdatedAt?: string;
  serverBaselineCreated: boolean;
  settingsDirty: boolean;
  events: LocalMedicationInventoryEvent[];
}

export interface LocalMedicationScheduleHistoryEntry {
  schedule: MedicationSchedulePreviewRequest;
  /** ISO instant from which this version became effective; absent = original. */
  effectiveFrom?: string;
}

/**
 * Medication-management state owned by the same durable record. It is an
 * optional schema-v1 extension: records created before management existed
 * derive safe defaults from their original submission when first read.
 */
export interface LocalMedicationManagement {
  intakeAdvice: string | null;
  /** Optional patient-specific appearance; absent on legacy records. */
  appearanceIcon?: string | null;
  appearanceColor?: string | null;
  criticalReminderEnabled: boolean;
  previousCriticalReminderEnabled?: boolean;
  notificationEffectiveFrom?: string;
  inventory?: LocalMedicationInventoryState;
  scheduleHistory?: LocalMedicationScheduleHistoryEntry[];
  scheduleEffectiveFrom?: string;
  serverPatientMedicationUpdatedAt?: string;
  serverMedicationPlanUpdatedAt?: string;
  syncedPatientMedicationSignature?: string;
  syncedMedicationPlanSignature?: string;
}

export interface LocalMedicationReminderRecord {
  schemaVersion: 1;
  /** Stable client-generated identity of the logical local reminder. */
  localId: string;
  /** Account that created the record. Other accounts must never see it. */
  ownerUserId: string;
  /** Health subject when known locally (self patient id or recipient). */
  subjectPatientId?: string;
  recipientName: string;
  isSelfRecipient: boolean;
  medicationName: string;
  genericName?: string | null;
  /** Full wizard snapshot, retained so the existing wizard can edit it. */
  draft: MedicationWizardDraft;
  /** Exact serializable backend submission for the current revision. */
  submission: MedicationWizardSubmission;
  /** Optional management extension (advice, critical flag, inventory ledger). */
  management?: LocalMedicationManagement;
  /** IANA timezone captured at creation; wall-clock times live there. */
  timezone: string;
  activeState: LocalReminderActiveState;
  syncState: LocalReminderSyncState;
  /** Monotonic local revision; every persisted edit/cancel increments it. */
  revision: number;
  /** Highest revision known to be reflected on the server. */
  syncedRevision: number;
  /** Per-stage synced revisions, so a partial creation can resume exactly. */
  patientMedicationSyncedRevision?: number;
  planSyncedRevision?: number;
  inventorySyncedRevision?: number;
  /** Stable attempt root; endpoint keys are derived from it. */
  attemptKey: string;
  patientMedicationClientId: string;
  planClientId: string;
  server: LocalReminderServerIds;
  /** Server plan `updated_at` at last sync — the cross-device conflict probe. */
  serverPlanUpdatedAt?: string;
  /** Canonical signature of the last schedule known to be on the server. */
  lastSyncedScheduleSignature?: string;
  syncAttemptCount: number;
  lastSyncAttemptAt?: string;
  nextRetryAt?: string;
  lastSyncError?: LocalReminderSyncError;
  notificationState: LocalNotificationState;
  notificationUpdatedAt?: string;
  /** Keyed by the planned occurrence instant (ISO UTC). */
  occurrenceActions: Record<string, LocalOccurrenceAction>;
  createdAt: string;
  updatedAt: string;
  cancelledAt?: string;
}

/** Deterministic local occurrence identity: local-<localId>-<epochMs>. */
export function localOccurrenceId(localId: string, dueAt: Date): string {
  return `local-${localId}-${dueAt.getTime()}`;
}

export function isLocalOccurrenceId(value: string): boolean {
  return /^local-.+-\d+$/.test(value);
}

export function parseLocalOccurrenceId(
  value: string,
): { localId: string; dueAt: Date } | null {
  if (!isLocalOccurrenceId(value)) return null;
  const withoutPrefix = value.slice("local-".length);
  const separator = withoutPrefix.lastIndexOf("-");
  if (separator <= 0) return null;
  const localId = withoutPrefix.slice(0, separator);
  const epoch = Number(withoutPrefix.slice(separator + 1));
  if (!Number.isFinite(epoch)) return null;
  return { localId, dueAt: new Date(epoch) };
}

/** A record still owes the server work until its revision is fully synced. */
export function hasPendingServerWork(
  record: LocalMedicationReminderRecord,
): boolean {
  if (record.syncState === "local_only_cancelled") return false;
  if (record.syncState === "permanent_failure") return false;
  return record.syncedRevision < record.revision || !record.server.planId;
}
