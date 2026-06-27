import { CalendarDateValue } from "./calendar";
import { TimeValue } from "./timePicker";

export type ReminderFrequencyType = "once_daily" | "twice_daily";

export type ReminderDoseTimeEntry = {
  time: TimeValue | null;
  dose: number | null;
};

export type MedicationReminderDetailsFormValue = {
  frequencyType: ReminderFrequencyType;
  startDate: CalendarDateValue | null;
  firstEntry: ReminderDoseTimeEntry;
  secondEntry: ReminderDoseTimeEntry | null;
};

export type ActiveReminderPicker =
  | null
  | "start_date"
  | "first_time"
  | "second_time"
  | "first_dose"
  | "second_dose";

export type MedicationReminderDetailsValidation = {
  startDate?: string;
  firstTime?: string;
  firstDose?: string;
  secondTime?: string;
  secondDose?: string;
  form?: string;
};

export type MedicationReminderDetailsPayload = {
  frequencyType: ReminderFrequencyType;
  startDate: CalendarDateValue;
  entries: Array<{
    order: 1 | 2;
    time: TimeValue;
    dose: number;
  }>;
};
