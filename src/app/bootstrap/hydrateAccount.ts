/**
 * hydrateAccountFromUser — single source of truth for populating the
 * account store from an authenticated user object.
 *
 * Used by BOTH:
 *   - useAppBootstrap (session restore at app launch)
 *   - LoginScreen (fresh login: phone/OTP verify and dev-login)
 *
 * This keeps restore and fresh-login behavior identical:
 *   accountInfo + onboardingCompleted come from the user object, and a
 *   patient with completed onboarding gets their self patient loaded.
 */

import { patientApi } from "@/src/lib/api/endpoints";
import { SalamatError } from "@/src/lib/api/errors";
import type { AuthUser } from "@/src/features/auth/types/auth.types";
import { useAccountStore } from "../state/accountStore";

export async function hydrateAccountFromUser(user: AuthUser): Promise<void> {
  const store = useAccountStore.getState();

  store.setAccountInfo({
    userId: user.user_id,
    email: user.email,
    role: user.role,
  });
  store.setOnboardingCompleted(user.onboarding_completed ?? false);

  // Patient with completed onboarding → load self patient profile
  if (user.role === "patient" && user.onboarding_completed) {
    try {
      const patient = await patientApi.me();
      store.setSelfPatient(patient);
      store.initializeActivePersonFromSelf();
    } catch (err) {
      // 404 = no profile yet (should not happen if onboarding done, but be defensive).
      // All other errors are non-fatal for the login flow (same as bootstrap).
      if (!(err instanceof SalamatError && err.status === 404)) {
        // intentionally non-fatal
      }
    }
  }
}
