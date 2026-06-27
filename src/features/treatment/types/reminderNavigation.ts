import { ReminderFrequencyType } from "./medicationReminderDetails";

export type ReminderAdvancedFrequencyType =
  | "on_demand"
  | "once_daily"
  | "twice_daily"
  | "more_options";

export type MedicationReminderDetailsRouteParams = {
  frequencyType: Extract<
    ReminderAdvancedFrequencyType,
    "once_daily" | "twice_daily"
  >;
  medicationUnitLabel?: string;
};

export type MedicationReminderAdvancedRouteParams = {
  frequencyType: Extract<ReminderAdvancedFrequencyType, "more_options">;
  medicationUnitLabel?: string;
};

export type MedicationReminderOnDemandResult = {
  frequencyType: "on_demand";
};

export type ReminderFrequencySelectionResult =
  | {
      action: "navigate_details";
      params: MedicationReminderDetailsRouteParams;
    }
  | {
      action: "navigate_advanced";
      params: MedicationReminderAdvancedRouteParams;
    }
  | {
      action: "skip_details";
      payload: MedicationReminderOnDemandResult;
    };

export type ReminderDetailsSupportedFrequency = Extract<
  ReminderFrequencyType,
  "once_daily" | "twice_daily"
>;
