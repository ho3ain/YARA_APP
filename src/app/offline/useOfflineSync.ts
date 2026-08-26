import { useEffect } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useNetInfo } from '@react-native-community/netinfo';
import { useOfflineQueue } from './offlineQueue';
import { reminderApi } from '@/src/lib/api/endpoints/reminder';
import { measurementApi } from '@/src/lib/api/endpoints/measurement';
import { activityApi } from '@/src/lib/api/endpoints/activity';
import { symptomApi } from '@/src/lib/api/endpoints/symptom';
import { useQueryClient } from '@tanstack/react-query';
import { reminderKeys } from '@/src/features/today/hooks/useReminders';

export function useOfflineSync() {
  const { queue, removeOperation, incrementRetry, setLastSyncTime } = useOfflineQueue();
  const netInfo = useNetInfo();
  const queryClient = useQueryClient();

  const isConnected = !!netInfo.isConnected && !!netInfo.isInternetReachable;

  const processQueue = async () => {
    if (!isConnected || queue.length === 0) return;

    let successCount = 0;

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
        }
        
        removeOperation(op.operationId);
        successCount++;
      } catch (error: any) {
        console.error("Offline sync error", error);
        
        // 409 Conflict: Backend state changed. Discard our client attempt to let the client fetch the fresh server state.
        // Or 400 Bad Request, 404 Not Found. We discard these to prevent infinite loops.
        if (error.response?.status >= 400 && error.response?.status < 500) {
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
