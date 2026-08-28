import { create } from "zustand";
import * as SecureStore from "expo-secure-store";

type PinState = {
  isPinEnabled: boolean;
  isUnlocked: boolean;
  checkPinStatus: () => Promise<void>;
  enablePin: (pin: string) => Promise<void>;
  disablePin: (currentPin: string) => Promise<boolean>;
  verifyPin: (pin: string) => Promise<boolean>;
  lockApp: () => void;
};

const PIN_KEY = "SALAMAT_APP_PIN";

export const usePinStore = create<PinState>((set, get) => ({
  isPinEnabled: false,
  isUnlocked: false,

  checkPinStatus: async () => {
    try {
      const pin = await SecureStore.getItemAsync(PIN_KEY);
      set({ isPinEnabled: !!pin, isUnlocked: !pin });
    } catch {
      set({ isPinEnabled: false, isUnlocked: true });
    }
  },

  enablePin: async (pin: string) => {
    await SecureStore.setItemAsync(PIN_KEY, pin);
    set({ isPinEnabled: true, isUnlocked: true });
  },

  disablePin: async (currentPin: string) => {
    const pin = await SecureStore.getItemAsync(PIN_KEY);
    if (pin === currentPin) {
      await SecureStore.deleteItemAsync(PIN_KEY);
      set({ isPinEnabled: false, isUnlocked: true });
      return true;
    }
    return false;
  },

  verifyPin: async (inputPin: string) => {
    const pin = await SecureStore.getItemAsync(PIN_KEY);
    if (pin === inputPin) {
      set({ isUnlocked: true });
      return true;
    }
    return false;
  },

  lockApp: () => {
    if (get().isPinEnabled) {
      set({ isUnlocked: false });
    }
  },
}));
