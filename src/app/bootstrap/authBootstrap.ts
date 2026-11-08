/**
 * Auth session restore.
 *
 * Flow:
 * 1. Check if refresh token exists in SecureStore.
 * 2. If yes → call /auth/refresh + /auth/me to get fresh tokens + user.
 * 3. If no or refresh fails → set status to 'unauthenticated'.
 *
 * On success, the access token is stored in the in-memory axios store
 * (lib/api/client.ts) via the interceptor. We return the user.
 */

import { accessTokenStore, authApi, setAuthEventHandler } from "@/src/lib/api";
import { refreshTokenStorage } from "@/src/lib/storage/secure";
import type { AuthUser } from "@/src/features/auth/types/auth.types";
import { useAuthStore } from "../state/authStore";

/**
 * Performs session restore.
 * - Returns the authenticated user if successful.
 * - Returns null if no session or refresh failed.
 */
export async function bootstrapAuth(): Promise<AuthUser | null> {
  const refreshToken = await refreshTokenStorage.get();
  if (!refreshToken) {
    return null;
  }

  try {
    const refreshed = await authApi.refresh({ refresh_token: refreshToken });
    // Save the new access token to in-memory store
    accessTokenStore.set(refreshed.access_token);
    // Store new refresh token (may be rotated)
    if (refreshed.refresh_token) {
      await refreshTokenStorage.set(refreshed.refresh_token);
    }
    // /me to get full user
    const me = refreshed.user ?? (await authApi.me());
    return me;
  } catch {
    // Refresh failed — clear storage
    await refreshTokenStorage.clear();
    return null;
  }
}

/**
 * Hook installer: sets up the API client's auth event handler.
 * Must be called once at app startup.
 */
export function installAuthEventBridge(): () => void {
  setAuthEventHandler((event) => {
    if (event === "refresh-failed" || event === "account-suspended") {
      useAuthStore.getState().setUnauthenticated();
    }
  });
  return () => setAuthEventHandler(null);
}
