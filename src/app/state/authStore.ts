import { create } from "zustand";
import { accessTokenStore } from "@/src/lib/api";
import type { AuthUser } from "@/src/features/auth/types/auth.types";

/**
 * Auth state machine:
 *   'initializing'  → Session is being restored (token check in progress)
 *   'unauthenticated' → No valid session; show AuthNavigator
 *   'authenticated' → Valid session; show BottomTabsNavigator
 *
 * The access token is stored in `accessTokenStore` (lib/api/client.ts) — memory only.
 * The refresh token is stored in SecureStore (lib/storage/secure.ts).
 * This store tracks the user object + status for UI navigation.
 */

export type AuthStatus = "initializing" | "unauthenticated" | "authenticated";

type AuthState = {
  status: AuthStatus;
  user: AuthUser | null;

  /**
   * Establish a session after Login or Register.
   * Stores the access token in memory + sets the user.
   */
  setSession: (user: AuthUser, accessToken: string) => void;

  /**
   * Restore a session (after bootstrap).
   * Does NOT touch the access token (already set by bootstrap).
   */
  setSessionUser: (user: AuthUser) => void;

  /** Clear session (logout / refresh failure). */
  setUnauthenticated: () => void;

  /** Update the user (e.g. after profile update). */
  setUser: (user: AuthUser) => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  status: "initializing",
  user: null,

  setSession: (user, accessToken) => {
    accessTokenStore.set(accessToken);
    set({ status: "authenticated", user });
  },

  setSessionUser: (user) => {
    set({ status: "authenticated", user });
  },

  setUnauthenticated: () => {
    accessTokenStore.clear();
    set({ status: "unauthenticated", user: null });
  },

  setUser: (user) => set({ user }),
}));
