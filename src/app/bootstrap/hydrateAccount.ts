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
      // This endpoint has one meaning for a 404: the optional self-patient
      // profile was never created (or no longer exists). Record that fact so
      // patient-scoped screens do not repeatedly ask the backend to resolve
      // an implicit self subject that is already known to be absent. Every
      // other failure stays unknown/non-fatal; a network problem must not be
      // misrepresented as a missing profile.
      if (
        err instanceof SalamatError &&
        (err.isPatientProfileRequired() || err.status === 404)
      ) {
        store.setSelfPatientStatus("absent");
      }
    }
  }
}
