export type ReminderFrequencyValue =
  | "once_daily"
  | "twice_daily"
  | "on_demand"
  | "more_options";

export type ReminderFrequencyOption = {
  value: ReminderFrequencyValue;
  label: string;
};

export const REMINDER_FREQUENCY_OPTIONS: ReminderFrequencyOption[] = [
  {
    value: "once_daily",
    label: "روزی یک بار",
  },
  {
    value: "twice_daily",
    label: "روزی دو بار",
  },
  {
    value: "on_demand",
    label: "در صورت نیاز (بدون ریمایندر)",
  },
  {
    value: "more_options",
    label: "به گزینه‌های بیشتری نیاز دارم",
  },
];
