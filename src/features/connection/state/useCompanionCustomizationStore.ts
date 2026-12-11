/**
 * Companion Customization Store.
 *
 * Persists local alias / nickname and appearance color theme for caregivers/companions
 * so patients can identify their companions with personal aliases (e.g. «مادر»، «همسر»)
 * and custom theme colors matching the medication palette.
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import * as SecureStore from "expo-secure-store";
import { serializeStorage } from "@/src/app/offline/serializedStorage";

export interface CompanionCustomization {
  alias?: string | null;
  colorId?: string | null;
}

interface CompanionCustomizationState {
  customizations: Record<string, CompanionCustomization>;
  setCustomization: (
    connectionId: string,
    data: Partial<CompanionCustomization>,
  ) => void;
  getAlias: (connectionId: string, fallbackName?: string) => string;
  getColorId: (connectionId: string, fallbackColor?: string) => string | null;
  clearCustomizations: () => void;
}

const secureStorage = serializeStorage(SecureStore);

export const useCompanionCustomizationStore =
  create<CompanionCustomizationState>()(
    persist(
      (set, get) => ({
        customizations: {},

        setCustomization: (connectionId, data) =>
          set((state) => ({
            customizations: {
              ...state.customizations,
              [connectionId]: {
                ...state.customizations[connectionId],
                ...data,
              },
            },
          })),

        getAlias: (connectionId, fallbackName = "همراه") => {
          const item = get().customizations[connectionId];
          return item?.alias?.trim() || fallbackName;
        },

        getColorId: (connectionId, fallbackColor = null) => {
          const item = get().customizations[connectionId];
          return item?.colorId || fallbackColor;
        },

        clearCustomizations: () => set({ customizations: {} }),
      }),
      {
        name: "yara_companion_customizations",
        storage: createJSONStorage(() => secureStorage),
      },
    ),
  );
