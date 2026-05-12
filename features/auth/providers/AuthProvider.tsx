// features/auth/providers/AuthProvider.tsx
import { useCurrentUser } from "@/features/auth/hooks/auth.hooks";
import { DEV_AUTH_BYPASS } from "@/services/api/config";
import { usePathname, useRouter, useSegments } from "expo-router";
import React, { createContext, useContext, useEffect } from "react";
import { authIntent } from "../navigation/auth-intent";

type User = any;

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const DEV_USER: User = {
  id: "dev-user",
  phone: "09120000000",
  name: "Dev User",
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data, isLoading } = useCurrentUser(!DEV_AUTH_BYPASS);

  const user = DEV_AUTH_BYPASS ? DEV_USER : (data ?? null);
  const loading = DEV_AUTH_BYPASS ? false : isLoading;
  const isAuthenticated = DEV_AUTH_BYPASS ? true : !!data;

  const value: AuthContextValue = {
    user,
    isLoading: loading,
    isAuthenticated,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within <AuthProvider />");
  }
  return ctx;
}

export function AuthNavigator() {
  if (DEV_AUTH_BYPASS) return null;

  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();

  useEffect(() => {
    if (isLoading) return;

    const rootGroup = segments[0];
    const inProtectedGroup = rootGroup === "(protected)";
    const inPublicGroup = rootGroup === "(public)";
    const inLoginRoute =
      inPublicGroup && segments[1] === "auth" && segments[2] === "login";

    if (!isAuthenticated && inProtectedGroup) {
      if (pathname !== "/auth/login") {
        authIntent.set(pathname);
        router.replace("/auth/login");
      }
      return;
    }

    if (isAuthenticated && inLoginRoute) {
      const target = authIntent.consume() ?? "/dashboard";
      if (pathname !== target) {
        router.replace(target);
      }
    }
  }, [isAuthenticated, isLoading, pathname, router, segments]);

  return null;
}
