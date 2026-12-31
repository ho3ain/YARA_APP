/**
 * Companion Customization Store.
 *
 * Persists local alias / nickname, appearance theme color, and channel preferences
 * (SMS, AI Voice Call) for caregivers/companions so patients can identify their companions
 * with personal aliases (e.g. «مادر»، «همسر») and custom theme colors matching the medication palette.
 */

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import * as SecureStore from "expo-secure-store";
import { serializeStorage } from "@/src/app/offline/serializedStorage";

export interface CompanionCustomization {
  alias?: string | null;
  colorId?: string | null;
  sms_enabled?: boolean;
  call_enabled?: boolean;
}

interface CompanionCustomizationState {
  customizations: Record<string, CompanionCustomization>;
  setCustomization: (
    connectionId: string,
    data: Partial<CompanionCustomization>,
  ) => void;
  getAlias: (connectionId: string, fallbackName?: string) => string;
  getColorId: (connectionId: string, fallbackColor?: string | null) => string | null;
  getSmsEnabled: (connectionId: string, fallback?: boolean) => boolean;
  getCallEnabled: (connectionId: string, fallback?: boolean) => boolean;
  clearCustomizations: () => void;
}

const secureStorage = serializeStorage({
  getItem: SecureStore.getItemAsync,
  setItem: SecureStore.setItemAsync,
  removeItem: SecureStore.deleteItemAsync,
});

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
          return item?.colorId !== undefined ? item.colorId : fallbackColor;
        },

        getSmsEnabled: (connectionId, fallback = true) => {
          const item = get().customizations[connectionId];
          return item?.sms_enabled !== undefined ? item.sms_enabled : fallback;
        },

        getCallEnabled: (connectionId, fallback = true) => {
          const item = get().customizations[connectionId];
          return item?.call_enabled !== undefined ? item.call_enabled : fallback;
        },

        clearCustomizations: () => set({ customizations: {} }),
      }),
      {
        name: "yara_companion_customizations",
        storage: createJSONStorage(() => secureStorage),
      },
    ),
  );
