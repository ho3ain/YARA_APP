import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import { openDoctorArea, openHubAction, openHubProfile } from "./navigation";
jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: { navigate: jest.fn() },
}));
beforeEach(() => jest.clearAllMocks());
it.each([
  [
    "doctorConsultation",
    Routes.Root.Consultation,
    { screen: Routes.Consultation.IntakeWizard },
  ],
  [
    "doctorMatching",
    Routes.Root.Consultation,
    { screen: Routes.Consultation.CareMatching, params: { role: "doctor" } },
  ],
  [
    "doctorBooking",
    Routes.Root.Professionals,
    { screen: Routes.Professionals.Directory, params: { role: "doctor" } },
  ],
  [
    "doctorLab",
    Routes.Root.Consultation,
    { screen: Routes.Consultation.NewCase },
  ],
  [
    "doctorDirectory",
    Routes.Root.Professionals,
    { screen: Routes.Professionals.Directory, params: { role: "doctor" } },
  ],
  [
    "pharmacistDirectory",
    Routes.Root.Professionals,
    { screen: Routes.Professionals.Directory, params: { role: "pharmacist" } },
  ],
  ["store", Routes.Root.HealthHubs, { screen: Routes.HealthHubs.Store }],
  [
    "catalog",
    Routes.Root.HealthHubs,
    { screen: Routes.HealthHubs.Store, params: { purpose: "reference" } },
  ],
  [
    "drugInteractions",
    Routes.Root.HealthHubs,
    { screen: Routes.HealthHubs.Store, params: { purpose: "interactions" } },
  ],
  [
    "pharmacies",
    Routes.Root.HealthHubs,
    { screen: Routes.HealthHubs.Pharmacies },
  ],
  [
    "teamConsultation",
    Routes.Root.Consultation,
    { screen: Routes.Consultation.NewCase },
  ],
  [
    "consultations",
    Routes.Root.Consultation,
    { screen: Routes.Consultation.Cases },
  ],
] as const)(
  "routes %s through the actual owning stack",
  (action, root, params) => {
    openHubAction(action);
    expect(navigationRef.navigate).toHaveBeenCalledWith(root, params);
  },
);
it("uses an explicit full nested path when returning from a hub to medication management", () => {
  openHubAction("reminders");
  expect(navigationRef.navigate).toHaveBeenCalledWith(
    Routes.Root.Main,
    {
      screen: Routes.Tabs.Treatment,
      params: { screen: Routes.Treatment.Home },
    },
    { pop: true },
  );
});
it("uses city filtering, not invented geolocation or distance", () => {
  const city = jest.fn();
  openHubAction("doctorCity", city);
  expect(city).toHaveBeenCalled();
  expect(navigationRef.navigate).not.toHaveBeenCalled();
});
it("preserves selected profile identity and role-specific specialty filters", () => {
  openHubProfile("qa-id");
  expect(navigationRef.navigate).toHaveBeenCalledWith(
    Routes.Root.Professionals,
    { screen: Routes.Professionals.Profile, params: { profileId: "qa-id" } },
  );
  openDoctorArea("حوزه");
  expect(navigationRef.navigate).toHaveBeenCalledWith(
    Routes.Root.Professionals,
    {
      screen: Routes.Professionals.Directory,
      params: { role: "doctor", specialty: "حوزه" },
    },
  );
});
