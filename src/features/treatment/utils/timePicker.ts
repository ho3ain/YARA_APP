import { ClockPoint, Meridiem, TimeValue } from "../types/timePicker";

export function createDefaultTimeValue(): TimeValue {
  return {
    hour: 8,
    minute: 0,
    meridiem: "AM",
  };
}

export function normalizeHour(value: number): number {
  if (Number.isNaN(value)) return 12;
  if (value <= 0) return 12;
  if (value > 12) return 12;
  return value;
}

export function normalizeMinute(value: number): number {
  if (Number.isNaN(value)) return 0;
  if (value < 0) return 0;
  if (value > 59) return 59;
  return value;
}

export function padTime(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatTimeValue(value?: TimeValue): string {
  if (!value) return "";
  return `${padTime(value.hour)}:${padTime(value.minute)} ${value.meridiem}`;
}

export function cloneTimeValue(value: TimeValue): TimeValue {
  return {
    hour: value.hour,
    minute: value.minute,
    meridiem: value.meridiem,
  };
}

export function getHourClockPoints(): ClockPoint[] {
  return Array.from({ length: 12 }, (_, index) => {
    const value = index + 1;
    const angle = value === 12 ? 0 : value * 30;
    return {
      value,
      label: String(value),
      angle,
    };
  });
}

export function getMinuteClockPoints(): ClockPoint[] {
  const values = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

  return values.map((value) => ({
    value,
    label: value === 0 ? "00" : String(value),
    angle: value === 0 ? 0 : (value / 5) * 30,
  }));
}

export function sanitizeHourText(text: string): string {
  return text.replace(/[^\d]/g, "").slice(0, 2);
}

export function sanitizeMinuteText(text: string): string {
  return text.replace(/[^\d]/g, "").slice(0, 2);
}

export function parseHourText(text: string): number {
  if (!text) return 12;
  return normalizeHour(Number(text));
}

export function parseMinuteText(text: string): number {
  if (!text) return 0;
  return normalizeMinute(Number(text));
}

export function toggleMeridiem(meridiem: Meridiem): Meridiem {
  return meridiem === "AM" ? "PM" : "AM";
}
