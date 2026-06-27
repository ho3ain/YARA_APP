import {
    ReminderAdvancedFrequencyType,
    ReminderFrequencySelectionResult,
} from "../types/reminderNavigation";

export function resolveReminderFrequencySelection(params: {
  frequencyType: ReminderAdvancedFrequencyType;
  medicationUnitLabel?: string;
}): ReminderFrequencySelectionResult {
  const { frequencyType, medicationUnitLabel } = params;

  switch (frequencyType) {
    case "on_demand":
      return {
        action: "skip_details",
        payload: {
          frequencyType: "on_demand",
        },
      };

    case "once_daily":
    case "twice_daily":
      return {
        action: "navigate_details",
        params: {
          frequencyType,
          medicationUnitLabel,
        },
      };

    case "more_options":
      return {
        action: "navigate_advanced",
        params: {
          frequencyType,
          medicationUnitLabel,
        },
      };

    default:
      return {
        action: "skip_details",
        payload: {
          frequencyType: "on_demand",
        },
      };
  }
}
