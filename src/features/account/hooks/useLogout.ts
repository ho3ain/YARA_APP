/**
 * useLogout — Phase 2 v3.
 *
 * Wraps the existing Phase 1 useLogout and additionally clears
 * the accountStore.
 */

import { useCallback } from "react";
import { useAuthStore } from "@/src/app/state/authStore";
import { useAccountStore } from "@/src/app/state/accountStore";
import { authApi } from "@/src/lib/api/endpoints";
import { refreshTokenStorage } from "@/src/lib/storage/secure";
import { accessTokenStore } from "@/src/lib/api";
import { clearOnboardingDraft } from "@/src/features/onboarding/services/onboardingDraft";

export function useLogout() {
  const setUnauthenticated = useAuthStore((s) => s.setUnauthenticated);
  const clearAccount = useAccountStore((s) => s.clearAccount);

  return useCallback(async () => {
    try {
      // Server-first: revoke the refresh token session on the backend, THEN
      // tear the local session down. The token came from secure storage —
      // never from a log or a fake. Any API failure must never trap the
      // user inside their account: the backend's logout is idempotent, and
      // the local teardown below runs regardless.
      const stored = await refreshTokenStorage.get();
      await authApi.logout(stored ?? undefined);
    } catch {
      // Ignore — proceed with local cleanup
    }
    setUnauthenticated();
    clearAccount();
    // The draft belongs to this account's onboarding only — account
    // isolation also means it never outlives the logout (§16 lifecycle).
    await clearOnboardingDraft();
    await refreshTokenStorage.clear();
    accessTokenStore.clear();
  }, [setUnauthenticated, clearAccount]);
}
