/**
 * Intro (first-run) store — device-scoped, NOT account-scoped.
 *
 * The three-screen intro belongs to the *device*, not to any account:
 * a user who has ever seen it (or already restored a session on this
 * install) must never be pulled back into it — not after logout, not
 * after switching accounts. That is why the flag lives in its own
 * store with a single AsyncStorage key, separate from settings and
 * from the onboarding draft (which IS account-scoped).
 *
 * Hydration is awaited by `useAppBootstrap` before the first render,
 * so the root phase decision (`unauthenticated && !seen` → intro) is
 * deterministic on frame one — no intro flash for returning users.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

import { STORAGE_KEYS } from "@/src/lib/storage/keys";

type IntroState = {
  /** True once storage has been read at boot. */
  hydrated: boolean;
  /** True when the intro was completed or skipped on this device. */
  seen: boolean;

  hydrate: () => Promise<void>;
  /** Idempotent: safe to call from both the intro CTA and bootstrap. */
  markSeen: () => Promise<void>;
};

export const useIntroStore = create<IntroState>((set, get) => ({
  hydrated: false,
  seen: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.INTRO_SEEN);
      set({ seen: raw === "true", hydrated: true });
    } catch {
      // A failed read must not wedge the app on the intro screen:
      // fail-open to "not seen" (first-run), same as a fresh install.
      set({ seen: false, hydrated: true });
    }
  },

  markSeen: async () => {
    if (get().seen) return;
    set({ seen: true });
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.INTRO_SEEN, "true");
    } catch {
      // In-memory truth is enough for this session; the next launch
      // would show the intro once more, which is merely annoying,
      // never a data-integrity issue.
    }
  },
}));
