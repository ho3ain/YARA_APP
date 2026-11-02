import { getFocusedRouteNameFromRoute, type Route } from "@react-navigation/native";
import { Routes } from "./routes";

/** Hide the medication selection, care-recipient creation, frequency, details and inventory steps; normal routes keep the tab bar. */
export function hidesTabBarForMedicationStep(route: Route<string> | undefined): boolean {
  if (!route || route.name !== Routes.Tabs.Treatment) return false;
  const active = getFocusedRouteNameFromRoute(route);
  return active === Routes.Treatment.MedicationInformation || active === Routes.Treatment.MedicationInventoryManagement || active === Routes.Treatment.SelectMeasurement || active === Routes.Treatment.SelectActivity || active === Routes.Treatment.SelectSymptom || active === Routes.Treatment.SelectMedication || active === Routes.Treatment.MedicationRecipient || active === Routes.Treatment.MeasurementRecipient || active === Routes.Treatment.MeasurementConfiguration || active === Routes.Treatment.ActivityRecipient || active === Routes.Treatment.SymptomRecipient || active === Routes.Reminder.Pattern || active === Routes.Reminder.Details || active === Routes.Reminder.Review || active === Routes.Treatment.AddCareRecipient || active === Routes.Reminder.Frequency || active === Routes.Reminder.Advanced || active === Routes.Reminder.MedicationReview || active === Routes.Reminder.MedicationDetails || active === Routes.Reminder.Inventory || active === Routes.Treatment.MedicationCondition || active === Routes.Treatment.MedicationConditionSearch;
}
