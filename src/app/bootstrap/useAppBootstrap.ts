import { Ionicons } from "@expo/vector-icons";
import * as Font from "expo-font";
import { useEffect, useState } from "react";

import { useAuthStore } from "../state/authStore";
import { bootstrapAuth } from "./authBootstrap";
import { loadFonts } from "./fonts";

export function useAppBootstrap() {
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const setAuthenticated = useAuthStore((s) => s.setAuthenticated);
  const setHydrated = useAuthStore((s) => s.setHydrated);

  useEffect(() => {
    let isMounted = true;

    async function init() {
      try {
        await Promise.all([loadFonts(), Font.loadAsync(Ionicons.font)]);

        const auth = await bootstrapAuth();

        if (!isMounted) {
          return;
        }

        setAuthenticated(auth.isAuthenticated);
      } finally {
        if (isMounted) {
          setHydrated(true);
          setIsBootstrapping(false);
        }
      }
    }

    init();

    return () => {
      isMounted = false;
    };
  }, [setAuthenticated, setHydrated]);

  return {
    isBootstrapping,
  };
}
