import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';

export interface OfflineOperation {
  operationId: string;
  occurrenceId: string;
  action: "COMPLETE" | "SKIP" | "UPDATE";
  payload: any;
  createdAt: number;
  retryCount: number;
  idempotencyKey: string;
}

interface OfflineQueueState {
  queue: OfflineOperation[];
  addOperation: (op: Omit<OfflineOperation, 'operationId' | 'createdAt' | 'retryCount' | 'idempotencyKey'>) => void;
  removeOperation: (operationId: string) => void;
  clearQueue: () => void;
  incrementRetry: (operationId: string) => void;
}

export const useOfflineQueue = create<OfflineQueueState>()(
  persist(
    (set) => ({
      queue: [],
      addOperation: (op) => set((state) => ({
        queue: [...state.queue, {
          ...op,
          operationId: uuidv4(),
          createdAt: Date.now(),
          retryCount: 0,
          idempotencyKey: uuidv4()
        }]
      })),
      removeOperation: (operationId) => set((state) => ({
        queue: state.queue.filter(op => op.operationId !== operationId)
      })),
      clearQueue: () => set({ queue: [] }),
      incrementRetry: (operationId) => set((state) => ({
        queue: state.queue.map(op => 
          op.operationId === operationId 
            ? { ...op, retryCount: op.retryCount + 1 } 
            : op
        )
      }))
    }),
    {
      name: 'salamat-offline-queue',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
