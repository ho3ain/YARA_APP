/**
 * Account Store — Phase 2 v3.
 *
 * Manages Account + Person state (NOT authentication — that's `authStore`).
 *
 * State:
 *   - accountInfo: who is logged in
 *   - selfPatient: the Patient profile linked to the account
 *   - activePerson: the currently-selected health subject (V1 = Self)
 *   - onboardingCompleted / isOnboarding: onboarding flow control
 *
 * Note: Active Person is NOT persisted in V1. Every session defaults to Self.
 */

import { create } from "zustand";
import type {
  AccountInfo,
  ActivePersonInfo,
  PatientProfile,
} from "@/src/features/account/types/account.types";

type AccountState = {
  accountInfo: AccountInfo | null;
  selfPatient: PatientProfile | null;
  activePerson: ActivePersonInfo | null;
  isOnboarding: boolean;
  onboardingCompleted: boolean;

  setAccountInfo: (info: AccountInfo | null) => void;
  setSelfPatient: (patient: PatientProfile | null) => void;
  setActivePerson: (person: ActivePersonInfo | null) => void;
  setIsOnboarding: (isOnboarding: boolean) => void;
  setOnboardingCompleted: (completed: boolean) => void;

  /**
   * Initialize the active person from the self patient.
   * Called after onboarding completes or on bootstrap.
   */
  initializeActivePersonFromSelf: () => void;

  /** Clear all account data — called on logout. */
  clearAccount: () => void;
};

const INITIAL_STATE = {
  accountInfo: null,
  selfPatient: null,
  activePerson: null,
  isOnboarding: false,
  onboardingCompleted: false,
};

export const useAccountStore = create<AccountState>((set, get) => ({
  ...INITIAL_STATE,

  setAccountInfo: (info) => set({ accountInfo: info }),
  setSelfPatient: (patient) => set({ selfPatient: patient }),
  setActivePerson: (person) => set({ activePerson: person }),
  setIsOnboarding: (isOnboarding) => set({ isOnboarding }),
  setOnboardingCompleted: (onboardingCompleted) =>
    set({ onboardingCompleted }),

  initializeActivePersonFromSelf: () => {
    const { selfPatient, accountInfo } = get();
    if (!selfPatient || !accountInfo) {
      return;
    }
    const fullName = `${selfPatient.first_name} ${selfPatient.last_name}`.trim();
    set({
      activePerson: {
        id: selfPatient.patient_id,
        type: "self",
        displayName: fullName || "من",
        avatarUrl: selfPatient.profile_picture_url,
        relationship: "self",
        permissions: [], // Self has all permissions
      },
    });
  },

  clearAccount: () => set({ ...INITIAL_STATE }),
}));
