import { useCallback } from "react";
import Toast from "react-native-toast-message";
import { Routes } from "@/src/navigation";
import { navigationRef } from "@/src/navigation/navigationRef";
import type { ContentResolvedSlot } from "@/src/lib/api/endpoints/content";
import { openExternalContentUrl } from "../model/contentBody";
import { openArticle, openJourney } from "../model/contentNavigation";
import { slotDestination, type ContentSlotDestination, type ContentSlotIntent } from "../model/contentSlots";
import { useContentInteraction } from "./useContentSignals";

/**
 * Where a slot's CTA actually goes.
 *
 * One function owns the whole path — resolve, navigate, record — for two reasons.
 *
 * First, the interaction has to be recorded against the article the reader was reading,
 * tagged with the `slot_id` that produced it, and the only moment that is accurate is the
 * press. Recording on render would count slots nobody touched; not recording at all leaves the
 * backend unable to tell a slot that worked from a slot that was ignored.
 *
 * Second, a slot must never look like it worked when the app has nowhere to go. An
 * `unreachable` intent is handled by the card, which renders no CTA at all; a refused
 * external link says so plainly. That is the difference between a real action and a toast
 * pretending one happened.
 *
 * The switch below is the only place a slot's destination becomes a route string, and each
 * branch calls a navigator that really mounts that screen (see `RootNavigator` and
 * `TreatmentStackNavigator`). `slotDestination` decides *where* an intent goes; this file only
 * knows *how* to get there.
 */
export function useContentSlotNavigation(articleId: string | null) {
  const interaction = useContentInteraction(articleId, "DETAIL");

  const navigateTo = useCallback((destination: ContentSlotDestination): void => {
    switch (destination.target) {
      case "content-article":
        openArticle(destination.articleId);
        return;
      case "content-journey":
        openJourney(destination.journeyId);
        return;
      case "treatment-medication-catalog":
        navigationRef.navigate(Routes.Tabs.Treatment, { screen: Routes.Treatment.SelectMedication });
        return;
      case "treatment-reminder-flow":
        // Medication creation starts at the catalog/custom-medication entry
        // of the dedicated 7-step medication wizard. The shared Pattern
        // flow is for measurement/activity/mood (see Routes.Reminder) and
        // has no medication to schedule when entered from a content slot.
        navigationRef.navigate(Routes.Tabs.Treatment, {
          screen: Routes.Treatment.SelectMedication,
        });
        return;
      case "treatment-measurement-flow":
        navigationRef.navigate(Routes.Tabs.Treatment, { screen: Routes.Treatment.SelectMeasurement });
        return;
      case "treatment-home":
        navigationRef.navigate(Routes.Tabs.Treatment, { screen: Routes.Treatment.Home });
        return;
      case "profile-home":
        navigationRef.navigate(Routes.Tabs.Profile, { screen: Routes.Account.Home });
        return;
    }
  }, []);

  return useCallback(
    (intent: ContentSlotIntent, slot: ContentResolvedSlot) => {
      const destination = slotDestination(intent);
      const slotId = typeof slot.slot_id === "string" ? slot.slot_id : null;

      if (destination) {
        navigateTo(destination);
        // Which kind of click this is comes from the slot, not from a guess.
        interaction.send({
          kind: slot.kind === "PRODUCT" ? "PRODUCT_CLICK" : "ACTION_CLICK",
          ...(slotId ? { slot_id: slotId } : {}),
        });
        return;
      }

      // A slot whose target is an explicit external URL is the one case where the backend
      // hands over a link rather than an in-app id — and it goes through the same scheme
      // check as every other external link in the app.
      const href = typeof slot.target?.url === "string" ? slot.target.url : null;
      if (href) {
        void openExternalContentUrl(href).then((opened) => {
          if (!opened) {
            Toast.show({ type: "info", text1: "این پیوند در برنامهٔ یارا باز نمی‌شود." });
          }
        });
        interaction.send({ kind: "ACTION_CLICK", ...(slotId ? { slot_id: slotId } : {}) });
        return;
      }

      if (process.env.NODE_ENV !== "production") {
        console.warn(`[content] slot has no executable target: ${String(slot.kind)}`);
      }
    },
    [interaction, navigateTo],
  );
}
