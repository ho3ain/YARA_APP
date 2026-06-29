export type ReminderPatternType =
  | "none"
  | "onceDaily"
  | "twiceDaily"
  | "interval"
  | "timesPerDay"
  | "weekdays"
  | "cyclic";

export type TimeString = string; // "08:30"

export type BasePattern = {
  type: ReminderPatternType;
};

export type NonePattern = BasePattern & {
  type: "none";
};

export type OnceDailyPattern = BasePattern & {
  type: "onceDaily";
  time: TimeString;
};

export type TwiceDailyPattern = BasePattern & {
  type: "twiceDaily";
  times: [TimeString, TimeString];
};

export type IntervalPattern = BasePattern & {
  type: "interval";
  everyHours: number;
  startTime: TimeString;
};

export type TimesPerDayPattern = BasePattern & {
  type: "timesPerDay";
  times: TimeString[];
};

export type WeekdaysPattern = BasePattern & {
  type: "weekdays";
  weekdays: number[]; // 0-6
  time: TimeString;
};

export type CyclicPattern = BasePattern & {
  type: "cyclic";
  onDays: number;
  offDays: number;
  times: TimeString[];
};

export type ReminderPattern =
  | NonePattern
  | OnceDailyPattern
  | TwiceDailyPattern
  | IntervalPattern
  | TimesPerDayPattern
  | WeekdaysPattern
  | CyclicPattern;
