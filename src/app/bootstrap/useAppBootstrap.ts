import { Ionicons } from "@expo/vector-icons";
import * as Font from "expo-font";
import { useEffect, useState } from "react";
import { useAuthStore } from "../state/authStore";
import {
  bootstrapAuth,
  installAuthEventBridge,
} from "./authBootstrap";
import { loadFonts } from "./fonts";

export function useAppBootstrap() {
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const setSessionUser = useAuthStore((s) => s.setSessionUser);
  const setUnauthenticated = useAuthStore((s) => s.setUnauthenticated);

  useEffect(() => {
    let isMounted = true;

    // Install API client → store bridge
    const uninstall = installAuthEventBridge();

    async function init() {
      try {
        await Promise.all([loadFonts(), Font.loadAsync(Ionicons.font)]);

        const user = await bootstrapAuth();

        if (!isMounted) {
          return;
        }

        if (user) {
          // Access token is already in axios store (set by bootstrapAuth)
          setSessionUser(user);
        } else {
          setUnauthenticated();
        }
      } catch {
        if (isMounted) {
          setUnauthenticated();
        }
      } finally {
        if (isMounted) {
          setIsBootstrapping(false);
        }
      }
    }

    init();

    return () => {
      isMounted = false;
      uninstall();
    };
  }, [setSessionUser, setUnauthenticated]);

  return {
    isBootstrapping,
  };
}
