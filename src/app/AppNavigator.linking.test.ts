/**
 * Deep-link contract for the consultation stack. Pins that every page is
 * addressable and that no duplicate/unknown route leaks into the map.
 */
import { linking } from "./linking";
import { Routes } from "@/src/navigation/routes";

jest.mock("expo-linking", () => ({
  createURL: (path: string) => `patienntapp://${path}`,
}));

type ScreenNode = { screens?: Record<string, ScreenNode | string> };

const config = linking.config as { screens: Record<string, ScreenNode> };

function asNode(value: ScreenNode | string | undefined): ScreenNode {
  return typeof value === "object" && value !== null ? value : {};
}

describe("consultation deep links", () => {
  it("registers the product scheme and the build scheme", () => {
    expect(linking.prefixes).toContain("salamat://");
    expect(linking.prefixes).toContain("patienntapp://");
  });

  it("maps all seven consultation routes exactly once", () => {
    const consultation = asNode(config.screens[Routes.Root.Consultation]);
    const paths = Object.values(consultation.screens ?? {});
    expect(Object.keys(consultation.screens ?? {})).toHaveLength(7);
    expect(new Set(paths.map(String)).size).toBe(7);
    expect(consultation.screens?.[Routes.Consultation.CaseDetail]).toBe(
      "consultation/case/:caseId",
    );
    expect(consultation.screens?.[Routes.Consultation.Home]).toBe(
      "consultation",
    );
  });

  it("keeps the pre-existing Today links untouched", () => {
    const main = asNode(config.screens[Routes.Root.Main]);
    const today = asNode(main.screens?.[Routes.Tabs.Today]);
    expect(today.screens?.[Routes.Today.ReminderDetail]).toBe(
      "today/reminder/:occurrenceId",
    );
  });
});

describe("professional directory deep links", () => {
  it("maps directory and individual profile under the mounted professionals flow", () => {
    const professional = asNode(config.screens[Routes.Root.Professionals]);
    expect(professional.screens).toEqual({
      [Routes.Professionals.Directory]: "professionals",
      [Routes.Professionals.Profile]: "professionals/:profileId",
    });
  });
});

describe("dedicated health hub deep links", () => {
  it("maps all seven frontend destinations without altering professional or consultation links", () => {
    const hubs = asNode(config.screens[Routes.Root.HealthHubs]);
    expect(hubs.screens).toEqual({
      [Routes.HealthHubs.Doctor]: "services/doctors",
      [Routes.HealthHubs.Pharmacy]: "services/pharmacy",
      [Routes.HealthHubs.Store]: "store",
      [Routes.HealthHubs.MedicationInfo]: "store/medication/:medicationId",
      [Routes.HealthHubs.Pharmacies]: "services/pharmacies",
      [Routes.HealthHubs.Specialties]: "services/doctor-specialties",
      [Routes.HealthHubs.Deals]: "store/deals",
    });
  });
});
