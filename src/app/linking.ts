import type { LinkingOptions } from "@react-navigation/native";
import * as Linking from "expo-linking";

/**
 * PD-12 — the deep-link scheme contract, decided explicitly (not silently):
 *
 *   - `salamat://` is the PRODUCT scheme: every payload the app or backend
 *     emits (notification `deep_link`, share text) uses it, and it is what
 *     product copy and tests reference.
 *   - `patienntapp` is the BUILD scheme (app.json `scheme`); `Linking.createURL`
 *     resolves to it, so both are registered and both open the app.
 *
 * No route is defined twice; this config is the single map. Content has no
 * deep-link route yet (the backend emits no content links).
 *
 * Consultation routes (2026-11-07): every page of the Support-gated
 * consultation stack is addressable, so a notification or a support reply can
 * open the exact case. Each maps 1:1 to `Routes.Consultation.*`; nothing is
 * invented. Kept in its own module so the link contract is testable without
 * mounting the whole navigation tree.
 */
export const linking: LinkingOptions<any> = {
  prefixes: [Linking.createURL("/"), "patienntapp://", "salamat://"],
  config: {
    screens: {
      "Root.Main": {
        screens: {
          "Tabs.Today": {
            screens: {
              "Today.ReminderDetail": "today/reminder/:occurrenceId",
              "Today.SymptomEntry": "today/symptom/:occurrenceId",
            },
          },
        },
      },
      "Root.HealthHubs": {
        screens: {
          "HealthHubs.Doctor": "services/doctors",
          "HealthHubs.Pharmacy": "services/pharmacy",
          "HealthHubs.Store": "store",
          "HealthHubs.MedicationInfo": "store/medication/:medicationId",
          "HealthHubs.Pharmacies": "services/pharmacies",
          "HealthHubs.Specialties": "services/doctor-specialties",
          "HealthHubs.Deals": "store/deals",
        },
      },
      "Root.Professionals": {
        screens: {
          "Professionals.Directory": "professionals",
          "Professionals.Profile": "professionals/:profileId",
        },
      },
      "Root.Consultation": {
        screens: {
          "Consultation.Home": "consultation",
          "Consultation.NewCase": "consultation/new",
          "Consultation.Cases": "consultation/cases",
          "Consultation.CaseDetail": "consultation/case/:caseId",
          "Consultation.SecureViewer": "consultation/file/:caseId",
          "Consultation.Wallet": "consultation/wallet",
          "Consultation.Plans": "consultation/plans",
        },
      },
    },
  },
};
