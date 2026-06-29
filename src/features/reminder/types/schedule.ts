export type ReminderPattern =
  | "none"
  | "once_daily"
  | "twice_daily"
  | "interval"
  | "times_per_day"
  | "weekdays"
  | "cyclic";

export type TimeOfDay = {
  hour: number;
  minute: number;
};

export type OnceDailyConfig = {
  pattern: "once_daily";
  time: TimeOfDay;
};

export type TwiceDailyConfig = {
  pattern: "twice_daily";
  times: [TimeOfDay, TimeOfDay];
};

export type IntervalUnit = "hour" | "day";

export type IntervalConfig = {
  pattern: "interval";
  every: number;
  unit: IntervalUnit;
  startTime?: TimeOfDay;
};

export type TimesPerDayConfig = {
  pattern: "times_per_day";
  times: TimeOfDay[];
};

export type WeekdaysConfig = {
  pattern: "weekdays";
  weekdays: number[];
  time: TimeOfDay;
};

export type CyclicConfig = {
  pattern: "cyclic";
  onDays: number;
  offDays: number;
  time: TimeOfDay;
};

export type NoneConfig = {
  pattern: "none";
};

export type ReminderSchedule =
  | NoneConfig
  | OnceDailyConfig
  | TwiceDailyConfig
  | IntervalConfig
  | TimesPerDayConfig
  | WeekdaysConfig
  | CyclicConfig;
