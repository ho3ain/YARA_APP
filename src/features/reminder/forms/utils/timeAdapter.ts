import { TimeValue } from "@/src/features/treatment/types/timePicker";

export function timeValueToString(value: TimeValue): string {
  let hour = value.hour;

  if (value.meridiem === "PM" && hour < 12) {
    hour += 12;
  }

  if (value.meridiem === "AM" && hour === 12) {
    hour = 0;
  }

  const hh = hour.toString().padStart(2, "0");
  const mm = value.minute.toString().padStart(2, "0");

  return `${hh}:${mm}`;
}

export function stringToTimeValue(time: string): TimeValue {
  const [hh, mm] = time.split(":").map(Number);

  const isPM = hh >= 12;
  let hour12 = hh % 12;
  if (hour12 === 0) hour12 = 12;

  return {
    hour: hour12,
    minute: mm,
    meridiem: isPM ? "PM" : "AM",
  };
}
