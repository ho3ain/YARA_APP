import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import {
  type InjectionSiteId,
  type PatientInjectionRecord,
  type InjectionSiteStatus,
  calculateSiteAgeCategory,
  INJECTION_SITE_DEFINITIONS,
} from "../types/injectionSite.types";

function generateRecordId(): string {
  const cryptoObject = globalThis.crypto as Crypto | undefined;
  if (cryptoObject && typeof cryptoObject.randomUUID === "function") {
    return cryptoObject.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export const INJECTION_HISTORY_STORAGE_KEY = "salamat.patient_injections.v1";

interface PatientInjectionHistoryState {
  records: PatientInjectionRecord[];
  hydrated: boolean;

  hydrate: () => Promise<void>;
  setServerRecords: (serverRecords: PatientInjectionRecord[]) => Promise<void>;
  recordInjection: (
    input: Omit<PatientInjectionRecord, "id">,
  ) => Promise<PatientInjectionRecord>;
  removeInjectionByOccurrence: (occurrenceId: string) => Promise<void>;
  updateInjectionByOccurrence: (
    occurrenceId: string,
    patch: Partial<Omit<PatientInjectionRecord, "id" | "occurrenceId">>,
  ) => Promise<PatientInjectionRecord | null>;
  getInjectionsForPatient: (patientId?: string) => PatientInjectionRecord[];
  getSiteStatus: (
    siteId: InjectionSiteId,
    patientId?: string,
    now?: Date,
  ) => InjectionSiteStatus;
  getLastInjectedSite: (patientId?: string) => PatientInjectionRecord | null;
  resetForTests: () => void;
}

let hydratePromise: Promise<void> | null = null;

export const usePatientInjectionHistoryStore =
  create<PatientInjectionHistoryState>((set, get) => ({
    records: [],
    hydrated: false,

    hydrate: async () => {
      if (get().hydrated) return;
      if (!hydratePromise) {
        hydratePromise = (async () => {
          try {
            const raw = await AsyncStorage.getItem(
              INJECTION_HISTORY_STORAGE_KEY,
            );
            if (raw) {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) {
                set({ records: parsed, hydrated: true });
                return;
              }
            }
            set({ records: [], hydrated: true });
          } catch {
            set({ records: [], hydrated: true });
          } finally {
            hydratePromise = null;
          }
        })();
      }
      await hydratePromise;
    },

    setServerRecords: async (serverRecords: PatientInjectionRecord[]) => {
      await get().hydrate();
      const serverIds = new Set(serverRecords.map((r) => r.id));
      const serverOccurrenceIds = new Set(
        serverRecords.map((r) => r.occurrenceId).filter(Boolean),
      );

      const localOnly = get().records.filter(
        (r) =>
          !serverIds.has(r.id) &&
          (!r.occurrenceId || !serverOccurrenceIds.has(r.occurrenceId)),
      );

      const merged = [...serverRecords, ...localOnly].sort(
        (a, b) =>
          new Date(b.injectedAt).getTime() - new Date(a.injectedAt).getTime(),
      );

      await AsyncStorage.setItem(
        INJECTION_HISTORY_STORAGE_KEY,
        JSON.stringify(merged),
      );
      set({ records: merged, hydrated: true });
    },

    recordInjection: async (input) => {
      await get().hydrate();
      const newRecord: PatientInjectionRecord = {
        ...input,
        id: generateRecordId(),
      };

      // Filter out any previous injection record linked to the exact same occurrenceId
      const current = get().records.filter(
        (r) => !input.occurrenceId || r.occurrenceId !== input.occurrenceId,
      );
      const nextRecords = [newRecord, ...current];

      await AsyncStorage.setItem(
        INJECTION_HISTORY_STORAGE_KEY,
        JSON.stringify(nextRecords),
      );
      set({ records: nextRecords });
      return newRecord;
    },

    removeInjectionByOccurrence: async (occurrenceId: string) => {
      await get().hydrate();
      const current = get().records;
      const filtered = current.filter((r) => r.occurrenceId !== occurrenceId);
      if (filtered.length !== current.length) {
        await AsyncStorage.setItem(
          INJECTION_HISTORY_STORAGE_KEY,
          JSON.stringify(filtered),
        );
        set({ records: filtered });
      }
    },

    updateInjectionByOccurrence: async (occurrenceId, patch) => {
      await get().hydrate();
      const current = get().records;
      const index = current.findIndex((r) => r.occurrenceId === occurrenceId);
      if (index === -1) return null;

      const updated = {
        ...current[index],
        ...patch,
      };
      const nextRecords = [...current];
      nextRecords[index] = updated;

      await AsyncStorage.setItem(
        INJECTION_HISTORY_STORAGE_KEY,
        JSON.stringify(nextRecords),
      );
      set({ records: nextRecords });
      return updated;
    },

    getInjectionsForPatient: (patientId?: string) => {
      const all = get().records;
      if (!patientId) return all;
      return all.filter((r) => !r.patientId || r.patientId === patientId);
    },

    getSiteStatus: (siteId: InjectionSiteId, patientId?: string, now = new Date()) => {
      const patientRecords = get().getInjectionsForPatient(patientId);
      const siteRecords = patientRecords
        .filter((r) => r.siteId === siteId)
        .sort(
          (a, b) =>
            new Date(b.injectedAt).getTime() - new Date(a.injectedAt).getTime(),
        );

      const latestAtSite = siteRecords[0];
      const { category, daysAgo } = calculateSiteAgeCategory(
        latestAtSite?.injectedAt,
        now,
      );

      const allSorted = [...patientRecords].sort(
        (a, b) =>
          new Date(b.injectedAt).getTime() - new Date(a.injectedAt).getTime(),
      );
      const isLastInjectedSite =
        allSorted.length > 0 && allSorted[0].siteId === siteId;

      return {
        siteId,
        category,
        daysAgo,
        lastInjectedAt: latestAtSite?.injectedAt,
        lastMedicationName: latestAtSite?.medicationName,
        isLastInjectedSite,
      };
    },

    getLastInjectedSite: (patientId?: string) => {
      const patientRecords = get().getInjectionsForPatient(patientId);
      if (patientRecords.length === 0) return null;
      const sorted = [...patientRecords].sort(
        (a, b) =>
          new Date(b.injectedAt).getTime() - new Date(a.injectedAt).getTime(),
      );
      return sorted[0] || null;
    },

    resetForTests: () => {
      set({ records: [], hydrated: true });
    },
  }));
