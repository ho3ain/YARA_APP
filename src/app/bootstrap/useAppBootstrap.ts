import { Ionicons } from "@expo/vector-icons";
import * as Font from "expo-font";
import { useEffect, useState } from "react";
import { useAuthStore } from "../state/authStore";
import { useSettingsStore } from "../state/settingsStore";
import { linkInstallPrincipalToAccount } from "@/src/lib/settings/installPrincipal";
import { useIntroStore } from "@/src/features/onboarding/state/introStore";
import { useTreatmentPlanStore } from "@/src/features/treatment/state/treatmentPlanStore";
import { useCustomMeasurementStore } from "@/src/features/treatment/state/customMeasurementStore";
import { useLocalMedicationReminderStore } from "@/src/features/reminder/local/localMedicationReminderStore";
import {
  bootstrapAuth,
  installAuthEventBridge,
} from "./authBootstrap";
import { hydrateAccountFromUser } from "./hydrateAccount";
import { loadFonts } from "./fonts";
import { installNotificationTapRouting } from "@/src/app/offline/localNotifications";
import { useOfflineQueue } from "@/src/app/offline/offlineQueue";

/**
 * Symptom notification “Dismiss this occurrence”, expressed through the
 * existing durable offline queue. A cold-start notification response can be
 * read before `bootstrapAuth()` restores the user; wait briefly for that
 * owner instead of creating an unowned operation the queue will correctly
 * refuse to replay. The deterministic key makes listener + cold-start (or a
 * later replay of the same response) converge on one SKIP.
 */
export async function enqueueSymptomNotificationDismiss({
  occurrenceId,
}: {
  occurrenceId: string;
}): Promise<void> {
  let ownerUserId = useAuthStore.getState().user?.user_id;
  for (let attempt = 0; !ownerUserId && attempt < 50; attempt += 1) {
    const auth = useAuthStore.getState();
    if (auth.status === "unauthenticated") return;
    await new Promise((resolve) => setTimeout(resolve, 100));
    ownerUserId = useAuthStore.getState().user?.user_id;
  }
  if (!ownerUserId) return;

  const idempotencyKey = `symptom-notification-dismiss-${occurrenceId}`;
  const queue = useOfflineQueue.getState();
  const alreadyQueued = queue.queue.some(
    (operation) =>
      operation.action === "SKIP" &&
      operation.occurrenceId === occurrenceId &&
      operation.idempotencyKey === idempotencyKey,
  );
  if (!alreadyQueued) {
    queue.addOperation({
      ownerUserId,
      occurrenceId,
      action: "SKIP",
      payload: {},
      idempotencyKey,
    });
  }
}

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
    const uninstallTapRouting = installNotificationTapRouting({
      onSymptomDismiss: enqueueSymptomNotificationDismiss,
    });

    async function init() {
      // Device-scoped settings are read *first*, on purpose: the theme mode and
      // the accessibility presets are consumed by the very first render, and
      // hydrating after the fonts would paint the wrong theme for a frame (which
      // is also how a "dark mode" setting ends up feeling broken).
      void useSettingsStore.getState().hydrate();
      void useTreatmentPlanStore.getState().hydrate();
      void useCustomMeasurementStore.getState().hydrate();
      void useLocalMedicationReminderStore.getState().hydrate();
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
          // lock is checked by RootNavigator on the authenticated transition,
          // which covers both restored sessions and fresh logins exactly once.
          void useSettingsStore.getState().pull();
          void useSettingsStore.getState().refreshDeviceState();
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
