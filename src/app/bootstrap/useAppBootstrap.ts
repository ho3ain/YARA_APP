import { Ionicons } from "@expo/vector-icons";
import * as Font from "expo-font";
import { useEffect, useState } from "react";
import { useAuthStore } from "../state/authStore";
import { useAccountStore } from "../state/accountStore";
import { accountApi, patientApi } from "@/src/lib/api/endpoints";
import {
  bootstrapAuth,
  installAuthEventBridge,
} from "./authBootstrap";
import { loadFonts } from "./fonts";
import { SalamatError } from "@/src/lib/api/errors";

export function useAppBootstrap() {
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const setSessionUser = useAuthStore((s) => s.setSessionUser);
  const setUnauthenticated = useAuthStore((s) => s.setUnauthenticated);
  const setAccountInfo = useAccountStore((s) => s.setAccountInfo);
  const setSelfPatient = useAccountStore((s) => s.setSelfPatient);
  const setOnboardingCompleted = useAccountStore(
    (s) => s.setOnboardingCompleted,
  );
  const initializeActivePerson = useAccountStore(
    (s) => s.initializeActivePersonFromSelf,
  );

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
          setSessionUser(user);
          // Load account info
          setAccountInfo({
            userId: user.user_id,
            email: user.email,
            role: user.role,
          });
          // Load onboarding status
          setOnboardingCompleted(user.onboarding_completed ?? false);

          // For patient role with completed onboarding, load patient profile
          if (user.role === "patient" && user.onboarding_completed) {
            try {
              const patient = await patientApi.me();
              if (isMounted) {
                setSelfPatient(patient);
                initializeActivePerson();
              }
            } catch (err) {
              // 404 = no profile yet (should not happen if onboarding done, but be defensive)
              if (!(err instanceof SalamatError && err.status === 404)) {
                // ignore other errors at bootstrap
              }
            }
          }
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
  }, [
    setSessionUser,
    setUnauthenticated,
    setAccountInfo,
    setSelfPatient,
    setOnboardingCompleted,
    initializeActivePerson,
  ]);

  return {
    isBootstrapping,
  };
}
