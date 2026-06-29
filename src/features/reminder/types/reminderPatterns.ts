export type ReminderPattern =
  | "interval"
  | "timesPerDay"
  | "weekdays"
  | "cyclic";

export type IntervalUnit = "hour" | "day" | "month";

export type IntervalConfig = {
  type: "interval";
  value: number;
  unit: IntervalUnit;
};

export type TimesPerDayConfig = {
  type: "timesPerDay";
  times: number;
};

export type WeekdaysConfig = {
  type: "weekdays";
  days: number[];
};

export type CyclicConfig = {
  type: "cyclic";
  onDays: number;
  offDays: number;
};

export type ReminderPatternConfig =
  | IntervalConfig
  | TimesPerDayConfig
  | WeekdaysConfig
  | CyclicConfig;
