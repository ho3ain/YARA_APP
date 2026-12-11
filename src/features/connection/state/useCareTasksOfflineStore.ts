/**
 * Care Tasks Offline Cache Store.
 *
 * Persists care tasks locally per patient profile so care tasks display
 * immediately upon opening without multi-stage loading spinners or delays,
 * and remains fully readable and responsive even when offline.
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import * as SecureStore from "expo-secure-store";
import { serializeStorage } from "@/src/app/offline/serializedStorage";
import type { CareTask } from "@/src/lib/api/endpoints/careTasks";

interface CareTasksOfflineState {
  cachedTasksByPatient: Record<string, CareTask[]>;
  setCachedTasks: (patientId: string, tasks: CareTask[]) => void;
  addCachedTask: (patientId: string, task: CareTask) => void;
  updateCachedTask: (taskId: string, updates: Partial<CareTask>) => void;
  removeCachedTask: (taskId: string) => void;
  getCachedTasks: (patientId: string) => CareTask[];
  clearCache: () => void;
}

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

export const useCareTasksOfflineStore = create<CareTasksOfflineState>()(
  persist(
    (set, get) => ({
      cachedTasksByPatient: {},

      setCachedTasks: (patientId, tasks) =>
        set((state) => ({
          cachedTasksByPatient: {
            ...state.cachedTasksByPatient,
            [patientId]: tasks,
          },
        })),

      addCachedTask: (patientId, task) =>
        set((state) => {
          const current = state.cachedTasksByPatient[patientId] ?? [];
          const exists = current.some((t) => t.id === task.id);
          const updated = exists
            ? current.map((t) => (t.id === task.id ? { ...t, ...task } : t))
            : [task, ...current];
          return {
            cachedTasksByPatient: {
              ...state.cachedTasksByPatient,
              [patientId]: updated,
            },
          };
        }),

      updateCachedTask: (taskId, updates) =>
        set((state) => {
          const nextMap: Record<string, CareTask[]> = {};
          for (const [patientId, tasks] of Object.entries(
            state.cachedTasksByPatient,
          )) {
            nextMap[patientId] = tasks.map((t) =>
              t.id === taskId ? { ...t, ...updates } : t,
            );
          }
          return { cachedTasksByPatient: nextMap };
        }),

      removeCachedTask: (taskId) =>
        set((state) => {
          const nextMap: Record<string, CareTask[]> = {};
          for (const [patientId, tasks] of Object.entries(
            state.cachedTasksByPatient,
          )) {
            nextMap[patientId] = tasks.filter((t) => t.id !== taskId);
          }
          return { cachedTasksByPatient: nextMap };
        }),

      getCachedTasks: (patientId) => {
        return get().cachedTasksByPatient[patientId] ?? [];
      },

      clearCache: () => set({ cachedTasksByPatient: {} }),
    }),
    {
      name: "salamat_care_tasks_offline_cache",
      storage: createJSONStorage(() => secureStorage),
    },
  ),
);
