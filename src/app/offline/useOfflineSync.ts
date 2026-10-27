import { useEffect } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useNetInfo } from '@react-native-community/netinfo';
import { useOfflineQueue } from './offlineQueue';
import { reminderApi } from '@/src/lib/api/endpoints/reminder';
import { measurementApi } from '@/src/lib/api/endpoints/measurement';
import { activityApi } from '@/src/lib/api/endpoints/activity';
import { symptomApi } from '@/src/lib/api/endpoints/symptom';
import { medicationApi } from '@/src/lib/api/endpoints/medication';
import { submitMedicationWizardSubmission } from '@/src/features/reminder/engine/medicationWizardSubmit';
import { useQueryClient } from '@tanstack/react-query';
import { reminderKeys } from '@/src/features/today/hooks/useReminders';
import { medicationKeys } from '@/src/features/treatment/hooks/useMedications';
import { useAuthStore } from '@/src/app/state/authStore';
import { processLocalMedicationReminders } from '@/src/features/reminder/local/localMedicationReminderSync';

// The hook is mounted globally (bootstrap) and on Today for its manual
// retry affordance. One module-level flight keeps reconnect/resume effects
// from replaying the same legacy operation twice concurrently.
let offlineSyncInFlight = false;

export function useOfflineSync() {
  const { queue, removeOperation, incrementRetry, setLastSyncTime } = useOfflineQueue();
  const netInfo = useNetInfo();
  const queryClient = useQueryClient();

  const isConnected = !!netInfo.isConnected && !!netInfo.isInternetReachable;

  const processQueue = async () => {
    if (!isConnected || offlineSyncInFlight) return;
    offlineSyncInFlight = true;

    try {
    let successCount = 0;

    // Durable local-first medication reminders are reconciled through their
    // own record lifecycle (stable client ids + per-stage revisions), even
    // when the legacy occurrence queue is empty.
    const localOutcomes = await processLocalMedicationReminders(
      useAuthStore.getState().user?.user_id,
    ).catch(() => []);
    successCount += localOutcomes.filter(
      (outcome) => outcome.state === "synced",
    ).length;

    // Process sequentially to maintain deterministic order (sorted by createdAt via the push order)
    for (const op of queue) {
      try {
        if (op.action === "COMPLETE") {
          await reminderApi.completeOccurrence(op.occurrenceId, op.payload?.reason, op.idempotencyKey);
        } else if (op.action === "SKIP") {
          await reminderApi.skipOccurrence(op.occurrenceId, op.payload?.reason, op.idempotencyKey);
        } else if (op.action === "UPDATE") {
          await reminderApi.updateOccurrence(op.occurrenceId, op.payload, op.idempotencyKey);
        } else if (op.action === "LOG_MEASUREMENT") {
          await measurementApi.createRecord(op.payload.patientId, op.payload.record, op.idempotencyKey);
          await reminderApi.completeOccurrence(op.occurrenceId, undefined, op.idempotencyKey + "-complete");
        } else if (op.action === "LOG_ACTIVITY") {
          // Idempotency headers guarantee we can safely replay this entire block if partial failure occurs
          await activityApi.logActivity(op.payload.record, op.idempotencyKey);
          await reminderApi.completeOccurrence(op.occurrenceId, undefined, op.idempotencyKey + "-complete");
        } else if (op.action === "LOG_SYMPTOM") {
          await symptomApi.logSymptom(op.payload.record, op.idempotencyKey);
          await reminderApi.completeOccurrence(op.occurrenceId, undefined, op.idempotencyKey + "-complete");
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
      } catch (error: any) {
        console.error("Offline sync error", error);
        
        // 409 Conflict: Backend state changed. Discard our client attempt to let the client fetch the fresh server state.
        // Or 400 Bad Request, 404 Not Found. We discard these to prevent infinite loops.
        // A queued medication-plan creation is the exception: silently
        // discarding it would lose a medication schedule the user confirmed,
        // so it stays pending and visible in the queued count for retry.
        if (
          op.action !== "CREATE_MEDICATION_WIZARD_PLAN" &&
          error.response?.status >= 400 &&
          error.response?.status < 500
        ) {
          removeOperation(op.operationId);
        } else {
          // Network errors or 5xx server errors - keep in queue
          incrementRetry(op.operationId);
        }
      }
    }

    if (successCount > 0) {
      // Re-fetch data from backend as source of truth and update our lastSyncTime
      setLastSyncTime(Date.now());
      queryClient.invalidateQueries({ queryKey: reminderKeys.all });
      queryClient.invalidateQueries({ queryKey: medicationKeys.all });
    }
    } finally {
      offlineSyncInFlight = false;
    }
  };

  // Trigger Sync on Network Reconnect
  useEffect(() => {
    if (isConnected) {
      processQueue();
    }
  }, [isConnected]);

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
  }, [isConnected]);

  return { processQueue, isConnected };
}
