import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { STORAGE_KEYS } from "@/src/lib/storage/keys";
import type { TreatmentSectionId } from "../types/treatment.types";

export interface TreatmentPlanOccurrenceAction {
  status: "completed" | "skipped" | "edited";
  actionedAt?: string;
  overrideTime?: string;
  overrideDose?: string;
  note?: string;
}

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
  category?: string;
  activeState?: "active" | "paused" | "cancelled";
  occurrenceActions?: Record<string, TreatmentPlanOccurrenceAction>;
}

const DELETED_KEYS_STORAGE = "salamat.treatment_deleted_plans.v1";

interface TreatmentPlanState {
  plans: TreatmentPlanItem[];
  deletedPlanIds: string[];
  deletedPlanTitles: string[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  addPlan: (
    item: Omit<TreatmentPlanItem, "createdAt">,
  ) => Promise<TreatmentPlanItem>;
  removePlan: (id: string) => Promise<void>;
  togglePausePlan: (id: string) => Promise<void>;
  setOccurrenceAction: (
    planId: string,
    dueKey: string,
    action: TreatmentPlanOccurrenceAction,
  ) => Promise<void>;
  clearOccurrenceAction: (planId: string, dueKey: string) => Promise<void>;
  resetForTests: () => void;
}

let hydratePromise: Promise<void> | null = null;

export const useTreatmentPlanStore = create<TreatmentPlanState>((set, get) => ({
  plans: [],
  deletedPlanIds: [],
  deletedPlanTitles: [],
  hydrated: false,

  hydrate: async () => {
    if (get().hydrated) return;
    if (!hydratePromise) {
      hydratePromise = (async () => {
        try {
          const raw = await AsyncStorage.getItem(STORAGE_KEYS.TREATMENT_PLANS);
          const rawDeleted = await AsyncStorage.getItem(DELETED_KEYS_STORAGE);
          let loadedPlans: TreatmentPlanItem[] = [];
          let loadedDeleted: { ids: string[]; titles: string[] } = {
            ids: [],
            titles: [],
          };

          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              loadedPlans = parsed;
            }
          }

          if (rawDeleted) {
            try {
              loadedDeleted = JSON.parse(rawDeleted);
            } catch {
              loadedDeleted = { ids: [], titles: [] };
            }
          }

          set({
            plans: loadedPlans,
            deletedPlanIds: loadedDeleted.ids || [],
            deletedPlanTitles: loadedDeleted.titles || [],
            hydrated: true,
          });
        } catch (e) {
          if (__DEV__) {
            console.warn("Failed to load treatment plans from storage", e);
          }
          set({
            plans: [],
            deletedPlanIds: [],
            deletedPlanTitles: [],
            hydrated: true,
          });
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

    // Remove from deleted tracking if re-added
    const nextDeletedIds = get().deletedPlanIds.filter((id) => id !== input.id);
    const nextDeletedTitles = get().deletedPlanTitles.filter(
      (t) => t.toLowerCase() !== trimmedTitle.toLowerCase(),
    );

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
      activeState: input.activeState ?? "active",
      occurrenceActions: input.occurrenceActions ?? {},
      createdAt: new Date().toISOString(),
    };

    let next: TreatmentPlanItem[];
    if (existingIndex >= 0) {
      next = current.map((p, idx) => (idx === existingIndex ? record : p));
    } else {
      next = [record, ...current];
    }

    set({
      plans: next,
      deletedPlanIds: nextDeletedIds,
      deletedPlanTitles: nextDeletedTitles,
    });
    await AsyncStorage.setItem(
      STORAGE_KEYS.TREATMENT_PLANS,
      JSON.stringify(next),
    );
    await AsyncStorage.setItem(
      DELETED_KEYS_STORAGE,
      JSON.stringify({ ids: nextDeletedIds, titles: nextDeletedTitles }),
    );
    return record;
  },

  removePlan: async (id: string) => {
    await get().hydrate();
    const target = get().plans.find((p) => p.id === id);
    const next = get().plans.filter((p) => p.id !== id);
    const nextDeletedIds = Array.from(new Set([...get().deletedPlanIds, id]));
    const nextDeletedTitles = target?.title
      ? Array.from(
          new Set([...get().deletedPlanTitles, target.title.trim().toLowerCase()]),
        )
      : get().deletedPlanTitles;

    set({
      plans: next,
      deletedPlanIds: nextDeletedIds,
      deletedPlanTitles: nextDeletedTitles,
    });
    await AsyncStorage.setItem(
      STORAGE_KEYS.TREATMENT_PLANS,
      JSON.stringify(next),
    );
    await AsyncStorage.setItem(
      DELETED_KEYS_STORAGE,
      JSON.stringify({ ids: nextDeletedIds, titles: nextDeletedTitles }),
    );
  },

  togglePausePlan: async (id: string) => {
    await get().hydrate();
    const next = get().plans.map((p) => {
      if (p.id !== id) return p;
      const nextState: "active" | "paused" =
        p.activeState === "paused" ? "active" : "paused";
      return { ...p, activeState: nextState };
    });
    set({ plans: next });
    await AsyncStorage.setItem(
      STORAGE_KEYS.TREATMENT_PLANS,
      JSON.stringify(next),
    );
  },

  setOccurrenceAction: async (planId, dueKey, action) => {
    await get().hydrate();
    const next = get().plans.map((p) => {
      if (p.id !== planId) return p;
      return {
        ...p,
        occurrenceActions: {
          ...(p.occurrenceActions || {}),
          [dueKey]: action,
        },
      };
    });
    set({ plans: next });
    await AsyncStorage.setItem(
      STORAGE_KEYS.TREATMENT_PLANS,
      JSON.stringify(next),
    );
  },

  clearOccurrenceAction: async (planId, dueKey) => {
    await get().hydrate();
    const next = get().plans.map((p) => {
      if (p.id !== planId) return p;
      const actions = { ...(p.occurrenceActions || {}) };
      delete actions[dueKey];
      return { ...p, occurrenceActions: actions };
    });
    set({ plans: next });
    await AsyncStorage.setItem(
      STORAGE_KEYS.TREATMENT_PLANS,
      JSON.stringify(next),
    );
  },

  resetForTests: () => {
    hydratePromise = null;
    set({
      plans: [],
      deletedPlanIds: [],
      deletedPlanTitles: [],
      hydrated: false,
    });
  },
}));
