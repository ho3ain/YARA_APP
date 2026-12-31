import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import * as SecureStore from 'expo-secure-store';
import { v4 as uuidv4 } from 'uuid';
import { serializeStorage } from './serializedStorage';

export interface OfflineOperation {
  operationId: string;
  /**
   * Account that created the operation. Optional only so queues persisted by
   * older builds can be read; unowned legacy rows are treated as unproven
   * and are never replayed or displayed under a later account.
   */
  ownerUserId?: string;
  /**
   * Reminder occurrence this operation completes, when there is one. A
   * manual symptom/mood entry is a durable health record with no occurrence
   * to complete, so it deliberately omits this field.
   */
  occurrenceId?: string;
  action:
    | "COMPLETE"
    | "SKIP"
    | "UNDO"
    | "UPDATE"
    | "LOG_MEASUREMENT"
    | "LOG_ACTIVITY"
    | "LOG_SYMPTOM"
    | "CREATE_MEDICATION_WIZARD_PLAN"
    | "CREATE_CARE_TASK"
    | "COMPLETE_CARE_TASK"
    | "CONFIRM_CARE_TASK"
    | "CANCEL_CARE_TASK"
    | "ASSIGN_CARE_TASK"
    | "CREATE_CARE_HANDOVER"
    | "RESPOND_CARE_HANDOVER"
    | "MUTE_CARE_CONNECTION"
    | "CREATE_CONSULTATION_CASE"
    | "SEND_CONSULTATION_MESSAGE";
  payload: any;
  createdAt: number;
  retryCount: number;
  /** Deterministic server rejection; retained for review, never silently discarded. */
  blockedStatus?: number;
  idempotencyKey: string;
}

/** Operations that may be shown/replayed for the currently signed-in account. */
export function selectOfflineOperationsForOwner(
  queue: readonly OfflineOperation[],
  ownerUserId: string | null | undefined,
): OfflineOperation[] {
  if (!ownerUserId) return [];
  return queue.filter((operation) => operation.ownerUserId === ownerUserId);
}

interface OfflineQueueState {
  queue: OfflineOperation[];
  lastSyncTime: number | null;
  setLastSyncTime: (time: number) => void;
  addOperation: (op: Omit<OfflineOperation, 'operationId' | 'createdAt' | 'retryCount'>) => void;
  removeOperation: (operationId: string) => void;
  clearQueue: () => void;
  incrementRetry: (operationId: string) => void;
  blockOperation: (operationId: string, status: number) => void;
}

// Ensure the queue (which may contain notes with PII) is stored securely
const secureStorage = serializeStorage({
  getItem: async (name: string): Promise<string | null> => {
    return (await SecureStore.getItemAsync(name)) || null;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    await SecureStore.setItemAsync(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
    await SecureStore.deleteItemAsync(name);
  },
});

export const useOfflineQueue = create<OfflineQueueState>()(
  persist(
    (set) => ({
      queue: [],
      lastSyncTime: null,
      setLastSyncTime: (time: number) => set({ lastSyncTime: time }),
      addOperation: (op) => set((state) => ({
        queue: [...state.queue, {
          ...op,
          operationId: uuidv4(),
          createdAt: Date.now(),
          retryCount: 0
        }]
      })),
      removeOperation: (operationId) => set((state) => ({
        queue: state.queue.filter(op => op.operationId !== operationId)
      })),
      clearQueue: () => set({ queue: [] }),
      blockOperation: (operationId, status) => set((state) => ({
        queue: state.queue.map(op => op.operationId === operationId
          ? { ...op, retryCount: op.retryCount + 1, blockedStatus: status }
          : op),
      })),
      incrementRetry: (operationId) => set((state) => ({
        queue: state.queue.map(op =>
          op.operationId === operationId
            ? { ...op, retryCount: op.retryCount + 1, blockedStatus: undefined }
            : op
        )
      }))
    }),
    {
      name: 'salamat-offline-queue',
      storage: createJSONStorage(() => secureStorage),
    }
  )
);
