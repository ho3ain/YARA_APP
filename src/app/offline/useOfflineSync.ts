import { useCallback, useEffect, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useNetInfo } from '@react-native-community/netinfo';
import {
  selectOfflineOperationsForOwner,
  useOfflineQueue,
} from './offlineQueue';
import { accessTokenStore } from '@/src/lib/api/client';
import { SalamatError } from '@/src/lib/api/errors';
import { reminderApi } from '@/src/lib/api/endpoints/reminder';
import { measurementApi } from '@/src/lib/api/endpoints/measurement';
import { activityApi } from '@/src/lib/api/endpoints/activity';
import { symptomApi } from '@/src/lib/api/endpoints/symptom';
import { careTasksApi } from "@/src/lib/api/endpoints/careTasks";
import { careHandoversApi } from "@/src/lib/api/endpoints/careHandovers";
import { connectionApi } from "@/src/lib/api/endpoints/connection";
import { medicationApi } from '@/src/lib/api/endpoints/medication';
import { submitMedicationWizardSubmission } from '@/src/features/reminder/engine/medicationWizardSubmit';
import { useQueryClient } from '@tanstack/react-query';
import { reminderKeys } from '@/src/features/today/hooks/useReminders';
import { medicationKeys } from '@/src/features/treatment/hooks/useMedications';
import { useAuthStore } from '@/src/app/state/authStore';
import { consultationCasesApi, consultationLifecycleApi } from '@/src/lib/api/endpoints';
import { consultationKeys } from '@/src/features/consultation/hooks/queryKeys';
import { processLocalMedicationReminders } from '@/src/features/reminder/local/localMedicationReminderSync';
import { isLocalOccurrenceId } from '@/src/features/reminder/local/localMedicationReminder.types';

// The hook is mounted globally (bootstrap) and on Today for its manual
// retry affordance. One module-level flight keeps reconnect/resume effects
// from replaying the same legacy operation twice concurrently.
let offlineSyncInFlight = false;

/** HTTP status from the app's normalized error, with a legacy Axios fallback. */
export function offlineReplayFailureStatus(error: unknown): number | undefined {
  if (error instanceof SalamatError) return error.status;
  if (!error || typeof error !== "object") return undefined;

  const candidate = error as {
    status?: unknown;
    response?: { status?: unknown };
  };
  if (typeof candidate.status === "number") return candidate.status;
  if (typeof candidate.response?.status === "number") {
    return candidate.response.status;
  }
  return undefined;
}

/**
 * A server verdict that replaying the exact operation cannot change.
 * 401 is excluded because re-authentication can make the same owner-scoped
 * operation valid again; 408/429 are time-dependent. Network errors and 5xx
 * remain retryable. Wizard creation keeps its stronger no-silent-loss rule
 * at the call site below.
 */
export function isDeterministicOfflineReplayFailure(error: unknown): boolean {
  const status = offlineReplayFailureStatus(error);
  return (
    status !== undefined &&
    status >= 400 &&
    status < 500 &&
    status !== 401 &&
    status !== 408 &&
    status !== 429
  );
}

export function useOfflineSync() {
  const netInfo = useNetInfo();
  const queryClient = useQueryClient();
  const [isSyncing, setIsSyncing] = useState(false);

  const isConnected = netInfo.isConnected !== false;

  const processQueue = useCallback(
    async (options: { retryBlocked?: boolean } = {}) => {
      if (!isConnected || offlineSyncInFlight) return;

    const auth = useAuthStore.getState();
    const ownerUserId = auth.user?.user_id;
    // Both sync engines write account-owned health data. Connectivity alone
    // is never authorization to replay them: a signed-out/expired session
    // must leave every operation untouched for its original owner.
    if (
      auth.status !== "authenticated" ||
      !ownerUserId ||
      !accessTokenStore.get()
    ) {
      return;
    }

    offlineSyncInFlight = true;
    setIsSyncing(true);

    try {
    let successCount = 0;
    const queueState = useOfflineQueue.getState();
    const { removeOperation, incrementRetry, blockOperation, setLastSyncTime } = queueState;
    const ownedQueue = selectOfflineOperationsForOwner(
      queueState.queue,
      ownerUserId,
    );

    // Durable local-first medication reminders are reconciled through their
    // own record lifecycle (stable client ids + per-stage revisions), even
    // when the legacy occurrence queue is empty.
    const localOutcomes = await processLocalMedicationReminders(
      ownerUserId,
    ).catch(() => []);
    successCount += localOutcomes.filter(
      (outcome) => outcome.state === "synced",
    ).length;

    // Process sequentially to maintain deterministic order (sorted by createdAt via the push order)
    for (const op of ownedQueue) {
      if (op.blockedStatus && !options.retryBlocked) continue;
      try {
        if (op.action === "COMPLETE") {
          if (isLocalOccurrenceId(op.occurrenceId as string)) {
            removeOperation(op.operationId);
            successCount++;
            continue;
          }
          await reminderApi.completeOccurrence(
            op.occurrenceId as string,
            op.payload?.reason,
            op.idempotencyKey,
          );
        } else if (op.action === "SKIP") {
          if (isLocalOccurrenceId(op.occurrenceId as string)) {
            removeOperation(op.operationId);
            successCount++;
            continue;
          }
          await reminderApi.skipOccurrence(
            op.occurrenceId as string,
            op.payload?.reason,
            op.idempotencyKey,
          );
        } else if (op.action === "UNDO") {
          if (isLocalOccurrenceId(op.occurrenceId as string)) {
            removeOperation(op.operationId);
            successCount++;
            continue;
          }
          await reminderApi.undoOccurrence(
            op.occurrenceId as string,
            op.idempotencyKey,
          );
        } else if (op.action === "UPDATE") {
          if (isLocalOccurrenceId(op.occurrenceId as string)) {
            removeOperation(op.operationId);
            successCount++;
            continue;
          }
          await reminderApi.updateOccurrence(
            op.occurrenceId as string,
            op.payload,
            op.idempotencyKey,
          );
        } else if (op.action === "LOG_MEASUREMENT") {
          await measurementApi.createRecord(op.payload.patientId, op.payload.record, op.idempotencyKey);
          if (op.occurrenceId && !isLocalOccurrenceId(op.occurrenceId)) {
            await reminderApi.completeOccurrence(op.occurrenceId as string, undefined, op.idempotencyKey + "-complete").catch(() => undefined);
          }
        } else if (op.action === "LOG_ACTIVITY") {
          // Idempotency headers guarantee we can safely replay this entire block if partial failure occurs
          await activityApi.logActivity(op.payload.record, op.idempotencyKey);
          if (op.occurrenceId && !isLocalOccurrenceId(op.occurrenceId)) {
            await reminderApi.completeOccurrence(op.occurrenceId as string, undefined, op.idempotencyKey + "-complete").catch(() => undefined);
          }
        } else if (op.action === "LOG_SYMPTOM") {
          // The queued record carries its original logged_at. Replay uses the
          // same principal-scoped Idempotency-Key, so a partially completed
          // earlier attempt resolves to the original log instead of a second
          // entry. Manual entries have no occurrence to complete.
          await symptomApi.logSymptom(op.payload.record, op.idempotencyKey);
          if (op.occurrenceId && !isLocalOccurrenceId(op.occurrenceId)) {
            await reminderApi.completeOccurrence(op.occurrenceId, undefined, op.idempotencyKey + "-complete").catch(() => undefined);
          }
        } else if (op.action === "CREATE_CARE_TASK") {
          // Care-task create is idempotent server-side (Idempotency-Key),
          // so replaying after a partial failure resolves to the original
          // task instead of a duplicate.
          await careTasksApi.create(op.payload.body, op.idempotencyKey);
        } else if (op.action === "COMPLETE_CARE_TASK") {
          await careTasksApi.complete(op.payload.taskId, op.idempotencyKey);
        } else if (op.action === "CONFIRM_CARE_TASK") {
          await careTasksApi.confirm(op.payload.taskId);
        } else if (op.action === "CANCEL_CARE_TASK") {
          await careTasksApi.cancel(op.payload.taskId);
        } else if (op.action === "ASSIGN_CARE_TASK") {
          await careTasksApi.assign(op.payload.taskId, op.payload.assignedToUserId);
        } else if (op.action === "CREATE_CARE_HANDOVER") {
          await careHandoversApi.create(op.payload.body);
        } else if (op.action === "RESPOND_CARE_HANDOVER") {
          if (op.payload.accept) {
            await careHandoversApi.acknowledge(op.payload.handoverId);
          } else {
            await careHandoversApi.decline(op.payload.handoverId);
          }
        } else if (op.action === "MUTE_CARE_CONNECTION") {
          await connectionApi.setNotificationMute(op.payload.connectionId, op.payload.muted);
        } else if (op.action === "CREATE_CONSULTATION_CASE") {
          // Consultation draft replay: three distinct server calls, each with
          // its OWN derived idempotency key, so a partially completed earlier
          // replay resolves to the original rows instead of duplicating them.
          // The case id comes from the server response — never from the client.
          const created = await consultationCasesApi.create(
            op.payload.body,
            op.idempotencyKey,
          );
          const caseId =
            typeof created?.case_id === "string" ? created.case_id : null;
          if (!caseId) {
            throw new SalamatError("BAD_GATEWAY", "CASE_ID_MISSING", 502);
          }
          await consultationCasesApi.submit(
            caseId,
            `${op.idempotencyKey}-submit`,
          );
          await consultationLifecycleApi.createPendingOrder({
            caseId,
            method: op.payload.method,
            serviceTypeKey: op.payload.serviceTypeKey,
          });
        } else if (op.action === "SEND_CONSULTATION_MESSAGE") {
          const { caseId, content, kind } = op.payload;
          if (kind === "followup") {
            await consultationCasesApi.replyToFollowUp(
              caseId,
              content,
              op.idempotencyKey,
            );
          } else {
            await consultationCasesApi.sendMessage(
              caseId,
              content,
              op.idempotencyKey,
            );
          }
        } else if (op.action === "CREATE_MEDICATION_WIZARD_PLAN") {
          // Replay the exact serialized wizard submission. Endpoint-scoped
          // keys make a partially completed replay safe to run again.
          await submitMedicationWizardSubmission(
            medicationApi,
            op.payload.submission,
            op.idempotencyKey,
          );
        }
        
        removeOperation(op.operationId);
        successCount++;
      } catch (error: unknown) {
        if (__DEV__) {
          const status = offlineReplayFailureStatus(error);
          const code =
            error instanceof SalamatError
              ? error.code
              : error && typeof error === "object"
                ? (error as { code?: unknown }).code
                : undefined;
          console.warn("[offline-sync] replay failed", {
            action: op.action,
            status,
            code: typeof code === "string" ? code : undefined,
          });
        }

        // Keep every rejected record: a 4xx may represent a conflict or a
        // partially completed multi-step write. Stop automatic retries and
        // expose the failure instead of silently losing confirmed user data.
        const status = offlineReplayFailureStatus(error);
        if (isDeterministicOfflineReplayFailure(error) && status !== undefined) {
          blockOperation(op.operationId, status);
        } else {
          incrementRetry(op.operationId);
        }
      }
    }

    if (successCount > 0) {
      // Re-fetch data from backend as source of truth and update our lastSyncTime
      setLastSyncTime(Date.now());
      queryClient.invalidateQueries({ queryKey: reminderKeys.all });
      queryClient.invalidateQueries({ queryKey: medicationKeys.all });
      queryClient.invalidateQueries({ queryKey: consultationKeys.all });
      queryClient.invalidateQueries({ queryKey: ["care-tasks"] });
      queryClient.invalidateQueries({ queryKey: ["care-handovers"] });
      queryClient.invalidateQueries({ queryKey: ["connection"] });
    }
    } finally {
      offlineSyncInFlight = false;
      setIsSyncing(false);
    }
  }, [isConnected, queryClient]);

  // Trigger Sync on Network Reconnect. Defer one macrotask so setState triggered
  // inside processQueue never runs synchronously in the effect body.
  useEffect(() => {
    if (!isConnected) return undefined;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void processQueue();
    });
    return () => {
      cancelled = true;
    };
  }, [isConnected, processQueue]);

  // Trigger Sync on App Resume / Launch
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active' && isConnected) {
        processQueue();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [isConnected, processQueue]);

  return { processQueue, isConnected, isSyncing };
}
