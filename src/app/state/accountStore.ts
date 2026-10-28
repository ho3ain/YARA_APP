/**
 * Account Store — Phase 2 v3.
 *
 * Manages Account + Person state (NOT authentication — that's `authStore`).
 *
 * State:
 *   - accountInfo: who is logged in
 *   - selfPatient: the Patient profile linked to the account
 *   - selfPatientStatus: whether that profile is known to exist, known not
 *     to exist, or has not been resolved yet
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

export type SelfPatientStatus = "unknown" | "present" | "absent";

type AccountState = {
  accountInfo: AccountInfo | null;
  selfPatient: PatientProfile | null;
  selfPatientStatus: SelfPatientStatus;
  activePerson: ActivePersonInfo | null;
  isOnboarding: boolean;
  onboardingCompleted: boolean;

  setAccountInfo: (info: AccountInfo | null) => void;
  setSelfPatient: (patient: PatientProfile | null) => void;
  setSelfPatientStatus: (status: SelfPatientStatus) => void;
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
  selfPatientStatus: "unknown" as SelfPatientStatus,
  activePerson: null,
  isOnboarding: false,
  onboardingCompleted: false,
};

export const useAccountStore = create<AccountState>((set, get) => ({
  ...INITIAL_STATE,

  setAccountInfo: (info) => set({ accountInfo: info }),
  setSelfPatient: (patient) =>
    set({
      selfPatient: patient,
      // All production callers that pass a profile have just proved the
      // self-patient exists. Passing null is an explicit "known absent"
      // signal; a fresh/logout store uses INITIAL_STATE's unknown instead.
      selfPatientStatus: patient ? "present" : "absent",
    }),
  setSelfPatientStatus: (selfPatientStatus) => set({ selfPatientStatus }),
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

/**
 * Whether an implicit-self, patient-scoped server query has a subject it can
 * legitimately resolve.
 *
 * `unknown` is deliberately permissive: session restoration and independent
 * feature hooks may run before the optional self-profile probe has settled,
 * and one classified 404 is preferable to incorrectly suppressing a valid
 * caregiver/self read. Once the app knows the self profile is absent and no
 * active subject is selected, repeating those requests can only reproduce
 * the same deterministic PATIENT_PROFILE_REQUIRED response.
 */
export function selectHasServerPatientContext(state: AccountState): boolean {
  if (state.activePerson || state.selfPatient) return true;
  return state.selfPatientStatus !== "absent";
}

export function useHasServerPatientContext(): boolean {
  return useAccountStore(selectHasServerPatientContext);
}
