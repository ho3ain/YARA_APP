import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { STORAGE_KEYS } from "@/src/lib/storage/keys";

/**
 * Device-local care recipients (FEAT-002 R-03).
 *
 * People added through the «افزودن فرد تحت مراقبت» wizard exist only on
 * this device — the creation step deliberately creates no server profile
 * (see AddCareRecipientScreen). Until now they lived in per-screen
 * `useState` and vanished on unmount, so the Progress recipient list could
 * never show them after the wizard closed.
 *
 * This store persists just the display facts (nickname, avatar persona /
 * color choice) in AsyncStorage — the same device-only pattern as
 * customMeasurementStore. Nothing here is health data and nothing is ever
 * sent to the server: a local person has no server `patient_id`, so the
 * Progress report for one is honestly empty rather than fetched.
 */
export interface LocalCareRecipient {
  /** Wizard id, `care-recipient-<timestamp>` — never a server id. */
  id: string;
  name: string;
  subtitle?: string;
  avatarPersona?: string | null;
  avatarColor?: string | null;
  createdAt: string;
}

interface LocalCareRecipientsState {
  recipients: LocalCareRecipient[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  addRecipient: (input: {
    id: string;
    name: string;
    subtitle?: string;
    avatarPersona?: string | null;
    avatarColor?: string | null;
  }) => Promise<LocalCareRecipient>;
  resetForTests: () => void;
}

let hydratePromise: Promise<void> | null = null;

export const useLocalCareRecipientsStore =
  create<LocalCareRecipientsState>((set, get) => ({
    recipients: [],
    hydrated: false,

    hydrate: async () => {
      if (get().hydrated) return;
      if (!hydratePromise) {
        hydratePromise = (async () => {
          try {
            const raw = await AsyncStorage.getItem(
              STORAGE_KEYS.LOCAL_CARE_RECIPIENTS,
            );
            if (raw) {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) {
                set({ recipients: parsed, hydrated: true });
                return;
              }
            }
            set({ recipients: [], hydrated: true });
          } catch (e) {
            if (__DEV__) {
              console.warn("Failed to load local care recipients", e);
            }
            set({ recipients: [], hydrated: true });
          } finally {
            hydratePromise = null;
          }
        })();
      }
      return hydratePromise;
    },

    addRecipient: async (input) => {
      await get().hydrate();
      const current = get().recipients;
      const name = input.name.trim();
      const existing = current.find((item) => item.id === input.id);
      if (existing) {
        return existing;
      }
      const record: LocalCareRecipient = {
        id: input.id,
        name,
        subtitle: input.subtitle,
        avatarPersona: input.avatarPersona ?? null,
        avatarColor: input.avatarColor ?? null,
        createdAt: new Date().toISOString(),
      };
      const next = [...current, record];
      set({ recipients: next });
      await AsyncStorage.setItem(
        STORAGE_KEYS.LOCAL_CARE_RECIPIENTS,
        JSON.stringify(next),
      );
      return record;
    },

    resetForTests: () => {
      hydratePromise = null;
      set({ recipients: [], hydrated: false });
    },
  }));

/** True for wizard-created device-local ids (never server patient ids). */
export function isLocalCareRecipientId(id: string | null | undefined): boolean {
  return Boolean(id && id.startsWith("care-recipient-"));
}
