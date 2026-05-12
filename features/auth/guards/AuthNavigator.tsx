import { usePathname, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { authIntent } from "../navigation/auth-intent";
import { useAuth } from "../providers/AuthProvider";

export function AuthNavigator() {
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
      return;
    }
  }, [isAuthenticated, isLoading, pathname, router, segments]);

  return null;
}
