import { CalendarDateValue } from "../types/calendar";
import {
    ActiveReminderPicker,
    MedicationReminderDetailsFormValue,
    MedicationReminderDetailsPayload,
    MedicationReminderDetailsValidation,
} from "../types/medicationReminderDetails";
import { TimeValue } from "../types/timePicker";

const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

export function isCalendarDateSelected(
  value: CalendarDateValue | null | undefined,
): value is CalendarDateValue {
  return Boolean(value?.year && value?.month && value?.day);
}

export function isTimeSelected(
  value: TimeValue | null | undefined,
): value is TimeValue {
  return Boolean(
    value &&
    value.hour >= 1 &&
    value.hour <= 12 &&
    value.minute >= 0 &&
    value.minute <= 59 &&
    (value.meridiem === "AM" || value.meridiem === "PM"),
  );
}

export function isDoseSelected(
  value: number | null | undefined,
): value is number {
  return typeof value === "number" && !Number.isNaN(value) && value >= 1;
}

export function getDefaultDoseValue(value?: number | null): number {
  if (typeof value !== "number" || Number.isNaN(value) || value < 1) {
    return 1;
  }

  return value;
}

export function getPickerTitle(picker: ActiveReminderPicker): string {
  switch (picker) {
    case "start_date":
      return "تاریخ شروع";
    case "first_time":
      return "زمان نوبت اول";
    case "second_time":
      return "زمان نوبت دوم";
    case "first_dose":
      return "دوز نوبت اول";
    case "second_dose":
      return "دوز نوبت دوم";
    default:
      return "";
  }
}

export function formatReminderDate(
  value: CalendarDateValue | null | undefined,
): string {
  if (!value) {
    return "";
  }

  const monthName = JALALI_MONTHS[value.month - 1] ?? String(value.month);
  return `${value.day} ${monthName} ${value.year}`;
}

export function formatReminderTime(
  value: TimeValue | null | undefined,
): string {
  if (!value) {
    return "";
  }

  const hour = String(value.hour).padStart(2, "0");
  const minute = String(value.minute).padStart(2, "0");
  const meridiemText = value.meridiem === "AM" ? "قبل‌ازظهر" : "بعدازظهر";

  return `${hour}:${minute} ${meridiemText}`;
}

export function convertTimeValueToMinutes(value: TimeValue): number {
  let hour24 = value.hour % 12;

  if (value.meridiem === "PM") {
    hour24 += 12;
  }

  if (value.meridiem === "AM" && value.hour === 12) {
    hour24 = 0;
  }

  return hour24 * 60 + value.minute;
}

export function areTimesEqual(first: TimeValue, second: TimeValue): boolean {
  return convertTimeValueToMinutes(first) === convertTimeValueToMinutes(second);
}

export function isSecondTimeAfterFirst(
  first: TimeValue,
  second: TimeValue,
): boolean {
  return convertTimeValueToMinutes(second) > convertTimeValueToMinutes(first);
}

export function validateMedicationReminderDetails(
  formValue: MedicationReminderDetailsFormValue,
): MedicationReminderDetailsValidation {
  const errors: MedicationReminderDetailsValidation = {};

  if (!isCalendarDateSelected(formValue.startDate)) {
    errors.startDate = "تاریخ شروع را انتخاب کنید";
  }

  if (!isTimeSelected(formValue.firstEntry.time)) {
    errors.firstTime = "زمان نوبت اول را انتخاب کنید";
  }

  if (!isDoseSelected(formValue.firstEntry.dose)) {
    errors.firstDose = "دوز نوبت اول را وارد کنید";
  }

  if (formValue.frequencyType === "twice_daily") {
    if (!isTimeSelected(formValue.secondEntry?.time)) {
      errors.secondTime = "زمان نوبت دوم را انتخاب کنید";
    }

    if (!isDoseSelected(formValue.secondEntry?.dose)) {
      errors.secondDose = "دوز نوبت دوم را وارد کنید";
    }

    if (
      isTimeSelected(formValue.firstEntry.time) &&
      isTimeSelected(formValue.secondEntry?.time)
    ) {
      if (
        areTimesEqual(formValue.firstEntry.time, formValue.secondEntry.time)
      ) {
        errors.secondTime = "زمان نوبت دوم نباید با نوبت اول یکسان باشد";
      } else if (
        !isSecondTimeAfterFirst(
          formValue.firstEntry.time,
          formValue.secondEntry.time,
        )
      ) {
        errors.secondTime = "زمان نوبت دوم باید بعد از نوبت اول باشد";
      }
    }
  }

  return errors;
}

export function isMedicationReminderDetailsValid(
  formValue: MedicationReminderDetailsFormValue,
): boolean {
  const errors = validateMedicationReminderDetails(formValue);
  return Object.keys(errors).length === 0;
}

export function buildMedicationReminderDetailsPayload(
  formValue: MedicationReminderDetailsFormValue,
): MedicationReminderDetailsPayload | null {
  if (!isMedicationReminderDetailsValid(formValue)) {
    return null;
  }

  const entries: MedicationReminderDetailsPayload["entries"] = [
    {
      order: 1,
      time: formValue.firstEntry.time as TimeValue,
      dose: formValue.firstEntry.dose as number,
    },
  ];

  if (formValue.frequencyType === "twice_daily" && formValue.secondEntry) {
    entries.push({
      order: 2,
      time: formValue.secondEntry.time as TimeValue,
      dose: formValue.secondEntry.dose as number,
    });
  }

  return {
    frequencyType: formValue.frequencyType,
    startDate: formValue.startDate as CalendarDateValue,
    entries,
  };
}
