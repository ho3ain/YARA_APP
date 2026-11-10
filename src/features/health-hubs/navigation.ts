import { navigationRef } from "@/src/navigation/navigationRef";
import { Routes } from "@/src/navigation/routes";
import type { HubAction } from "./catalog";
export function openHubAction(action: HubAction, onCity?: () => void) {
  switch (action) {
    case "doctorCity":
      onCity?.();
      return;
    case "doctorDirectory":
      navigationRef.navigate(Routes.Root.Professionals, {
        screen: Routes.Professionals.Directory,
        params: { role: "doctor" },
      });
      return;
    case "pharmacistDirectory":
      navigationRef.navigate(Routes.Root.Professionals, {
        screen: Routes.Professionals.Directory,
        params: { role: "pharmacist" },
      });
      return;
    case "catalog":
    case "medicationGuide":
    case "drugInteractions":
      navigationRef.navigate(Routes.Root.HealthHubs, {
        screen: Routes.HealthHubs.Store,
        params: {
          purpose: action === "drugInteractions" ? "interactions" : "reference",
        },
      });
      return;
    case "store":
      navigationRef.navigate(Routes.Root.HealthHubs, {
        screen: Routes.HealthHubs.Store,
      });
      return;
    case "pharmacies":
      navigationRef.navigate(Routes.Root.HealthHubs, {
        screen: Routes.HealthHubs.Pharmacies,
      });
      return;
    case "teamConsultation":
      navigationRef.navigate(Routes.Root.Consultation, {
        screen: Routes.Consultation.NewCase,
      });
      return;
    case "consultations":
      navigationRef.navigate(Routes.Root.Consultation, {
        screen: Routes.Consultation.Cases,
      });
      return;
    case "reminders":
      navigationRef.navigate(
        Routes.Root.Main,
        {
          screen: Routes.Tabs.Treatment,
          params: { screen: Routes.Treatment.Home },
        },
        { pop: true },
      );
      return;
  }
}
export function openHubProfile(profileId: string) {
  navigationRef.navigate(Routes.Root.Professionals, {
    screen: Routes.Professionals.Profile,
    params: { profileId },
  });
}

export function openDoctorArea(specialty: string) {
  navigationRef.navigate(Routes.Root.Professionals, {
    screen: Routes.Professionals.Directory,
    params: { role: "doctor", specialty },
  });
}
