import { useEffect, useState } from "react";
import { useAuthStore } from "../state/authStore";
import { bootstrapAuth } from "./authBootstrap";
import { loadFonts } from "./fonts";

export function useAppBootstrap() {
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const setAuthenticated = useAuthStore((s) => s.setAuthenticated);
  const setHydrated = useAuthStore((s) => s.setHydrated);

  useEffect(() => {
    async function init() {
      try {
        await loadFonts();

        const auth = await bootstrapAuth();

        setAuthenticated(auth.isAuthenticated);
      } finally {
        setHydrated(true);
        setIsBootstrapping(false);
      }
    }

    init();
  }, [setAuthenticated, setHydrated]);

  return {
    isBootstrapping,
  };
}
