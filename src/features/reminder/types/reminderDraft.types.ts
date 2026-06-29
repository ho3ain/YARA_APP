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
  unit?: string;
  unitLabel?: string;
  dose?: number;
};

export type ReminderSchedule = {
  times?: TimeOfDay[];
  intervalHours?: number;
  daysOfWeek?: number[];
};

export type ReminderDraft = {
  targetType?: ReminderTargetType;

  recipient?: ReminderRecipient;

  pattern?: ReminderPatternType;

  schedule?: ReminderSchedule;

  startDate?: string;

  medicationDetails?: MedicationDetails;
};

export type ReminderDraftMode = "create" | "edit";
