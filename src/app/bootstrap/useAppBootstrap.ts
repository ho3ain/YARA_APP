import { Ionicons } from "@expo/vector-icons";
import * as Font from "expo-font";
import { useEffect, useState } from "react";
import { useAuthStore } from "../state/authStore";
import { useSettingsStore } from "../state/settingsStore";
import { usePinStore } from "../state/pinStore";
import { linkInstallPrincipalToAccount } from "@/src/lib/settings/installPrincipal";
import { useIntroStore } from "@/src/features/onboarding/state/introStore";
import {
  bootstrapAuth,
  installAuthEventBridge,
} from "./authBootstrap";
import { hydrateAccountFromUser } from "./hydrateAccount";
import { loadFonts } from "./fonts";
import { installNotificationTapRouting } from "@/src/app/offline/localNotifications";

export function useAppBootstrap() {
  const [isBootstrapping, setIsBootstrapping] = useState(true);

  const setSessionUser = useAuthStore((s) => s.setSessionUser);
  const setUnauthenticated = useAuthStore((s) => s.setUnauthenticated);

  useEffect(() => {
    let isMounted = true;

    // Install API client → store bridge
    const uninstall = installAuthEventBridge();
    // Tapping a reminder notification routes through the app's existing
    // linking config (cold start + warm). No-op in tests/expo web.
    const uninstallTapRouting = installNotificationTapRouting();

    async function init() {
      // Device-scoped settings are read *first*, on purpose: the theme mode and
      // the accessibility presets are consumed by the very first render, and
      // hydrating after the fonts would paint the wrong theme for a frame (which
      // is also how a "dark mode" setting ends up feeling broken).
      void useSettingsStore.getState().hydrate();
      // The intro flag must be resolved BEFORE the first phase decision:
      // a returning device must never flash the intro on frame one.
      await useIntroStore.getState().hydrate();

      try {
        const [customFontsLoaded] = await Promise.all([
          loadFonts(),
          Font.loadAsync(Ionicons.font),
        ]);
        // P0 §21: a font failure must never block the app — loadFonts()
        // already flipped the resolver to system fonts; this only surfaces it.
        if (!customFontsLoaded && __DEV__) {
          console.warn("[bootstrap] continuing boot with system fonts");
        }

        const user = await bootstrapAuth();

        if (!isMounted) {
          return;
        }

        if (user) {
          setSessionUser(user);
          // A restored session proves this device has been used before —
          // it must never be pulled back into the first-run intro, even
          // if the flag was never written (e.g. an upgraded install).
          void useIntroStore.getState().markSeen();
          // Hydrate account store (accountInfo, onboarding status, self patient)
          await hydrateAccountFromUser(user);

          // Account-backed settings are pulled after auth (they need a token) and
          // never block boot: until they land, the cached values render. The app
          // lock is checked in the same breath, because the navigator decides
          // whether to show the PIN gate from that state.
          void useSettingsStore.getState().pull();
          void useSettingsStore.getState().refreshDeviceState();
          void usePinStore.getState().checkPinStatus();
          // A previously-guest install gets attached to the account it just signed
          // into, so its export quota follows the person instead of resetting.
          void linkInstallPrincipalToAccount();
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
      uninstallTapRouting();
    };
  }, [setSessionUser, setUnauthenticated]);

  return {
    isBootstrapping,
  };
}
