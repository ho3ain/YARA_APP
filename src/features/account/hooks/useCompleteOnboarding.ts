/**
 * useCompleteOnboarding — the single exit from the onboarding phase.
 *
 * Semantics (unchanged from the Phase-2 screens this consolidates):
 *   - `PATCH /auth/onboarding-status` is best-effort: the local store
 *     drives the phase, so a failed PATCH must never trap the user in
 *     onboarding. It is retried on the next login (the user flag is
 *     still false server-side).
 *   - No manual navigation: flipping `onboardingCompleted`/`isOnboarding`
 *     makes RootNavigator re-key to the main phase by itself.
 *
 * `advanceTo` (Phase 8) completes onboarding on the way to the optional
 * connection question instead of the main app — same truthfulness, one
 * more optional step. The PATCH still runs first either way.
 */

import { useCallback } from "react";

import { useAccountStore } from "@/src/app/state/accountStore";
import { useOnboardingStatus } from "./useAccount";

export function useCompleteOnboarding() {
  const setOnboardingCompleted = useAccountStore((s) => s.setOnboardingCompleted);
  const setIsOnboarding = useAccountStore((s) => s.setIsOnboarding);
  const setSelfPatientStatus = useAccountStore((s) => s.setSelfPatientStatus);
  const updateOnboarding = useOnboardingStatus();

  return useCallback(async () => {
    try {
      await updateOnboarding.mutateAsync({ step: 1, completed: true });
    } catch {
      // Non-fatal by design (see above).
    }

    // Patient-profile creation is explicitly optional in onboarding. If a
    // patient-role account reaches this single exit without a self profile
    // or another selected subject, that absence is now known locally; main
    // patient-scoped queries must wait for profile completion instead of
    // reproducing the backend's deterministic profile-required 404.
    // Caregiver exits are intentionally excluded: a caregiver account may
    // also have a linked/dual Patient that this store has not resolved.
    const account = useAccountStore.getState();
    if (
      account.accountInfo?.role === "patient" &&
      !account.selfPatient &&
      !account.activePerson
    ) {
      setSelfPatientStatus("absent");
    }

    setOnboardingCompleted(true);
    setIsOnboarding(false);
  }, [
    setIsOnboarding,
    setOnboardingCompleted,
    setSelfPatientStatus,
    updateOnboarding,
  ]);
}
