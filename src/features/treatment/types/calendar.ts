export type CalendarType = "jalali" | "gregorian";

export type CalendarDateValue = {
  year: number;
  month: number;
  day: number;
  calendarType: CalendarType;
};

export type CalendarMonthItem = {
  value: number;
  label: string;
};

export type CalendarDayCell = {
  key: string;
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
};
