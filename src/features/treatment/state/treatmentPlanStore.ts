import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { STORAGE_KEYS } from "@/src/lib/storage/keys";
import type { TreatmentSectionId } from "../types/treatment.types";

export interface TreatmentPlanItem {
  id: string;
  sectionId: TreatmentSectionId;
  title: string;
  subtitle?: string;
  unitCode?: string;
  scheduleLabel?: string;
  pattern?: string;
  times?: string[];
  patientId?: string;
  createdAt: string;
}

interface TreatmentPlanState {
  plans: TreatmentPlanItem[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  addPlan: (item: Omit<TreatmentPlanItem, "createdAt">) => Promise<TreatmentPlanItem>;
  removePlan: (id: string) => Promise<void>;
  resetForTests: () => void;
}

let hydratePromise: Promise<void> | null = null;

export const useTreatmentPlanStore = create<TreatmentPlanState>((set, get) => ({
  plans: [],
  hydrated: false,

  hydrate: async () => {
    if (get().hydrated) return;
    if (!hydratePromise) {
      hydratePromise = (async () => {
        try {
          const raw = await AsyncStorage.getItem(STORAGE_KEYS.TREATMENT_PLANS);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              set({ plans: parsed, hydrated: true });
              return;
            }
          }
          set({ plans: [], hydrated: true });
        } catch (e) {
          if (__DEV__) {
            console.warn("Failed to load treatment plans from storage", e);
          }
          set({ plans: [], hydrated: true });
        } finally {
          hydratePromise = null;
        }
      })();
    }
    return hydratePromise;
  },

  addPlan: async (input) => {
    await get().hydrate();
    const current = get().plans;
    const trimmedTitle = input.title.trim();

    // Check if an identical plan already exists in this section
    const existingIndex = current.findIndex(
      (p) =>
        p.sectionId === input.sectionId &&
        p.title.trim().toLowerCase() === trimmedTitle.toLowerCase() &&
        p.patientId === input.patientId,
    );

    const record: TreatmentPlanItem = {
      ...input,
      title: trimmedTitle,
      createdAt: new Date().toISOString(),
    };

    let next: TreatmentPlanItem[];
    if (existingIndex >= 0) {
      next = current.map((p, idx) => (idx === existingIndex ? record : p));
    } else {
      next = [record, ...current];
    }

    set({ plans: next });
    await AsyncStorage.setItem(
      STORAGE_KEYS.TREATMENT_PLANS,
      JSON.stringify(next),
    );
    return record;
  },

  removePlan: async (id: string) => {
    await get().hydrate();
    const next = get().plans.filter((p) => p.id !== id);
    set({ plans: next });
    await AsyncStorage.setItem(
      STORAGE_KEYS.TREATMENT_PLANS,
      JSON.stringify(next),
    );
  },

  resetForTests: () => {
    hydratePromise = null;
    set({ plans: [], hydrated: false });
  },
}));
