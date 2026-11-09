/**
 * The ONLY place that turns a catalog destination into a real navigation action.
 * Disabled features never reach here (the UI does not make them pressable), and
 * dynamic destinations are resolved from REAL data — never from a guess.
 *
 * `navigate` is a deliberately narrow local binding: the typed navigation ref has
 * ~120 overloads, while the catalog stores route names as strings. The cast is
 * `unknown`-based (never `any`) and every destination originates from
 * `src/navigation/routes.ts`, so no undeclared route can be reached.
 */
import { useCallback, useRef } from "react";
import type { LayoutChangeEvent, ScrollView } from "react-native";

import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import type {
  ServiceDestination,
  ServiceFeature,
} from "../catalog/serviceHubCatalog";

import type { ServiceHubData } from "./useServiceHubData";

type LooseNavigate = (name: string, params?: unknown) => void;
const navigate = navigationRef.navigate as unknown as LooseNavigate;

export function useServiceHubNavigation(data: ServiceHubData) {
  const scrollRef = useRef<ScrollView | null>(null);
  const sectionY = useRef<Record<string, number>>({});

  const onSectionLayout = useCallback(
    (section: string) => (event: LayoutChangeEvent) => {
      sectionY.current[section] = event.nativeEvent.layout.y;
    },
    [],
  );

  const scrollTo = useCallback((section: string) => {
    scrollRef.current?.scrollTo({
      y: sectionY.current[section] ?? 0,
      animated: true,
    });
  }, []);

  const open = useCallback(
    (feature: ServiceFeature): void => {
      const dest: ServiceDestination = feature.destination;
      if (!dest) return;
      if (dest.kind === "scroll") {
        scrollTo(dest.section);
        return;
      }
      if (dest.kind === "dynamic") {
        if (dest.key === "refill_inventory") {
          if (data.refill.firstLocalId) {
            navigate(Routes.Treatment.MedicationInventoryManagement, {
              localId: data.refill.firstLocalId,
            });
            return;
          }
          navigate(Routes.Treatment.Home);
          return;
        }
        if (dest.key === "case_detail") {
          if (data.firstOpenCaseId) {
            navigate(Routes.Root.Consultation, {
              screen: Routes.Consultation.CaseDetail,
              params: { caseId: data.firstOpenCaseId },
            });
            return;
          }
          scrollTo("activity");
          return;
        }
        navigate(Routes.Support.Tickets);
        return;
      }
      if (dest.kind === "root") {
        navigate(dest.root, { screen: dest.screen, params: dest.params });
        return;
      }
      navigate(dest.route, dest.params);
    },
    [data.refill.firstLocalId, data.firstOpenCaseId, scrollTo],
  );

  return { scrollRef, onSectionLayout, scrollTo, open };
}
