export type ReminderTargetType =
  | "medication"
  | "measurement"
  | "activity"
  | "mood";

export type ReminderRecipient = {
  id: string;
  name: string;
};

export type MedicationDetails = {
  medicationId: string;
  medicationName: string;

  dose?: number;
  unit?: string;

  inventoryTracking?: {
    enabled: boolean;
    currentStock?: number;
    lowStockThreshold?: number;
  };
};

export type MeasurementDetails = {
  measurementType:
    | "blood_pressure"
    | "blood_sugar"
    | "weight"
    | "temperature"
    | "custom";

  label?: string;
};

export type ActivityDetails = {
  activityType: "walk" | "exercise" | "stretch" | "custom";

  label?: string;
};

export type MoodDetails = {
  label?: string;
};

export type ReminderTargetDetails =
  | MedicationDetails
  | MeasurementDetails
  | ActivityDetails
  | MoodDetails;
