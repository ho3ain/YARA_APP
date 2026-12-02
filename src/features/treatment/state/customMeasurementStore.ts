import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { STORAGE_KEYS } from "@/src/lib/storage/keys";

export interface CustomMeasurementDefinition {
  id: string;
  displayName: string;
  unitCode: string;
  allowedUnitCodes?: string[];
  valueType?: "single" | "compound";
  createdAt: string;
}

function generateCustomId(): string {
  const cryptoObject = globalThis.crypto as Crypto | undefined;
  if (cryptoObject && typeof cryptoObject.randomUUID === "function") {
    return `custom-${cryptoObject.randomUUID()}`;
  }
  return `custom-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 9)}`;
}

interface CustomMeasurementState {
  customMeasurements: CustomMeasurementDefinition[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  addCustomMeasurement: (measurement: {
    displayName: string;
    unitCode: string;
    allowedUnitCodes?: string[];
    valueType?: "single" | "compound";
  }) => Promise<CustomMeasurementDefinition>;
  removeCustomMeasurement: (id: string) => Promise<void>;
  resetForTests: () => void;
}

let hydratePromise: Promise<void> | null = null;

export const useCustomMeasurementStore = create<CustomMeasurementState>(
  (set, get) => ({
    customMeasurements: [],
    hydrated: false,

    hydrate: async () => {
      if (get().hydrated) return;
      if (!hydratePromise) {
        hydratePromise = (async () => {
          try {
            const raw = await AsyncStorage.getItem(
              STORAGE_KEYS.CUSTOM_MEASUREMENTS,
            );
            if (raw) {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) {
                set({ customMeasurements: parsed, hydrated: true });
                return;
              }
            }
            set({ customMeasurements: [], hydrated: true });
          } catch (e) {
            if (__DEV__) {
              console.warn("Failed to load custom measurements from storage", e);
            }
            set({ customMeasurements: [], hydrated: true });
          } finally {
            hydratePromise = null;
          }
        })();
      }
      return hydratePromise;
    },

    addCustomMeasurement: async (input) => {
      await get().hydrate();
      const current = get().customMeasurements;
      const trimmedName = input.displayName.trim();

      // Check if already exists (case-insensitive name match)
      const existing = current.find(
        (item) => item.displayName.trim().toLowerCase() === trimmedName.toLowerCase(),
      );

      if (existing) {
        // Update unit if changed
        const updated = current.map((item) =>
          item.id === existing.id
            ? { ...item, unitCode: input.unitCode, allowedUnitCodes: input.allowedUnitCodes ?? item.allowedUnitCodes }
            : item,
        );
        set({ customMeasurements: updated });
        await AsyncStorage.setItem(
          STORAGE_KEYS.CUSTOM_MEASUREMENTS,
          JSON.stringify(updated),
        );
        return existing;
      }

      const newRecord: CustomMeasurementDefinition = {
        id: generateCustomId(),
        displayName: trimmedName,
        unitCode: input.unitCode,
        allowedUnitCodes: input.allowedUnitCodes,
        valueType: input.valueType ?? "single",
        createdAt: new Date().toISOString(),
      };

      const next = [newRecord, ...current];
      set({ customMeasurements: next });
      await AsyncStorage.setItem(
        STORAGE_KEYS.CUSTOM_MEASUREMENTS,
        JSON.stringify(next),
      );
      return newRecord;
    },

    removeCustomMeasurement: async (id: string) => {
      await get().hydrate();
      const next = get().customMeasurements.filter((item) => item.id !== id);
      set({ customMeasurements: next });
      await AsyncStorage.setItem(
        STORAGE_KEYS.CUSTOM_MEASUREMENTS,
        JSON.stringify(next),
      );
    },

    resetForTests: () => {
      hydratePromise = null;
      set({ customMeasurements: [], hydrated: false });
    },
  }),
);
