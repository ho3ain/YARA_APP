export type Meridiem = "AM" | "PM";

export type TimeValue = {
  hour: number;
  minute: number;
  meridiem: Meridiem;
};

export type TimePickerMode = "clock" | "input";

export type TimePickerStep = "hour" | "minute";

export type ClockPoint = {
  value: number;
  label: string;
  angle: number;
};
