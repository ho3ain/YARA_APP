export type ReminderTargetType =
  | "medication"
  | "measurement"
  | "activity"
  | "mood";

export type ReminderPatternType =
  | "none"
  | "daily"
  | "everyXDays"
  | "onceDaily"
  | "twiceDaily"
  | "interval"
  | "cyclic"
  | "weekly";

export type TimeOfDay = {
  hour: number;
  minute: number;
};

export type ReminderRecipient = {
  id: string;
  name: string;
};

export type MedicationDetails = {
  medicationId?: string;
  medicationName: string;
  isCustom?: boolean;
  unit?: string;
  unitLabel?: string;
  dose?: number;
  conditionState?: 'CATALOG' | 'PREFER_NOT_TO_SAY' | 'OTHER';
  conditionId?: string;
  conditionCustom?: string;
  /**
   * Optional catalog/stock facts the review screen renders when present.
   * The current draft writers do not populate them yet — the fields exist so
   * the review contract matches what it is allowed to display.
   */
  genericName?: string;
  perReminderQuantity?: number;
  currentStock?: number;
  lowStockThreshold?: number;
};

export type ReminderSchedule = {
  times?: TimeOfDay[];
  intervalHours?: number;
  everyXDays?: number;
  daysOfWeek?: number[];
};

export type MeasurementDraftDetails = {
  definitionId: string;
  displayName: string;
  valueType: string;
  unitCode: string;
  allowedUnitCodes?: string[];
  targetConfig?: Record<string, unknown>;
  isCustom?: boolean;
};

export type ActivityDraftDetails = {
  templateId?: string;
  customName?: string;
  displayName: string;
  metricType: string;
  unitCode: string | null;
};

export type SymptomDraftDetails = {
  symptomId: string;
  displayName: string;
};

export type ReminderDraft = {
  targetType?: ReminderTargetType;

  recipient?: ReminderRecipient;

  pattern?: ReminderPatternType;

  schedule?: ReminderSchedule;

  startDate?: string;

  medicationDetails?: MedicationDetails;
  
  measurementDetails?: MeasurementDraftDetails;

  activityDetails?: ActivityDraftDetails;

  symptomDetails?: SymptomDraftDetails;

  instructions?: string[];

  notes?: string;

  priority?: "normal" | "important" | "urgent";

  patientConfirmationRequired?: boolean;
};

export type ReminderDraftMode = "create" | "edit";
