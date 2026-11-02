import type { Route } from "@react-navigation/native";
import { Routes } from "./routes";
import { hidesTabBarForMedicationStep } from "./medicationFlowTabVisibility";

function treatmentRoute(screen: string): Route<string> {
  return { key: "treatment", name: Routes.Tabs.Treatment,
    state: { index: 1, routes: [{ key: "home", name: Routes.Treatment.Home }, { key: "step", name: screen }] },
  } as unknown as Route<string>;
}
describe("medication step tab visibility", () => {
  it.each([Routes.Treatment.MedicationInformation, Routes.Treatment.MedicationInventoryManagement, Routes.Treatment.SelectMeasurement, Routes.Treatment.SelectActivity, Routes.Treatment.SelectSymptom, Routes.Treatment.MeasurementConfiguration, Routes.Treatment.MeasurementRecipient, Routes.Treatment.ActivityRecipient, Routes.Treatment.SymptomRecipient, Routes.Reminder.Pattern, Routes.Reminder.Details, Routes.Reminder.Review, Routes.Treatment.SelectMedication, Routes.Treatment.MedicationRecipient, Routes.Treatment.AddCareRecipient, Routes.Reminder.Frequency, Routes.Reminder.Advanced, Routes.Reminder.MedicationReview, Routes.Reminder.MedicationDetails, Routes.Reminder.Inventory, Routes.Treatment.MedicationCondition, Routes.Treatment.MedicationConditionSearch])("hides on %s", (screen) => {
    expect(hidesTabBarForMedicationStep(treatmentRoute(screen))).toBe(true);
  });
  it("restores the bar when navigating back or entering another screen", () => {
    expect(hidesTabBarForMedicationStep(treatmentRoute(Routes.Treatment.Home))).toBe(false);
    expect(hidesTabBarForMedicationStep({ key: "today", name: Routes.Tabs.Today })).toBe(false);
    expect(hidesTabBarForMedicationStep(undefined)).toBe(false);
  });
  it("also recognizes a nested screen passed before navigator state is initialized", () => {
    expect(hidesTabBarForMedicationStep({ key: "t", name: Routes.Tabs.Treatment, params: { screen: Routes.Treatment.SelectMedication } })).toBe(true);
  });
});
