import { useEffect } from 'react';
import { useOfflineQueue } from './offlineQueue';
import { useNetInfo } from './mockNetInfo';
import { reminderApi } from '@/src/lib/api/endpoints/reminder';
import { useQueryClient } from '@tanstack/react-query';
import { reminderKeys } from '@/src/features/today/hooks/useReminders';

export function useOfflineSync() {
  const { queue, removeOperation, incrementRetry } = useOfflineQueue();
  const { isConnected } = useNetInfo();
  const queryClient = useQueryClient();

  useEffect(() => {
    const processQueue = async () => {
      if (!isConnected || queue.length === 0) return;

      for (const op of queue) {
        try {
          if (op.action === "COMPLETE") {
            await reminderApi.completeOccurrence(op.occurrenceId, op.payload?.reason);
          } else if (op.action === "SKIP") {
            await reminderApi.skipOccurrence(op.occurrenceId, op.payload?.reason);
          } else if (op.action === "UPDATE") {
            await reminderApi.updateOccurrence(op.occurrenceId, op.payload);
          }
          
          removeOperation(op.operationId);
        } catch (error: any) {
          console.error("Offline sync error", error);
          if (error.response?.status >= 400 && error.response?.status < 500) {
            // Client error, likely invalid now, remove it to prevent endless loop
            removeOperation(op.operationId);
          } else {
            incrementRetry(op.operationId);
          }
        }
      }

      if (queue.length > 0) {
        // Only invalidate if we had operations
        queryClient.invalidateQueries({ queryKey: reminderKeys.all });
      }
    };

    processQueue();
  }, [isConnected, queue.length]);
}
