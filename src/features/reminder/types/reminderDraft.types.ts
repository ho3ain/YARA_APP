export type ReminderTargetType =
  | "medication"
  | "measurement"
  | "activity"
  | "mood";

export type ReminderPatternType =
  | "none"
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
};

export type ReminderSchedule = {
  times?: TimeOfDay[];
  intervalHours?: number;
  daysOfWeek?: number[];
};

export type MeasurementDraftDetails = {
  definitionId: string;
  displayName: string;
  valueType: string;
  unitCode: string;
  targetConfig?: Record<string, unknown>;
};

export type ActivityDraftDetails = {
  templateId: string;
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
};

export type ReminderDraftMode = "create" | "edit";
