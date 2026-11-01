import { minutesToTime, timeToMinutes } from "../forms/utils/timeAdapter";
/** Advance two hours; if that slot is occupied, move forward an hour at a time. */
export function nextMeasurementEntryTime(times: string[]): string {
  const taken = new Set(times.map(timeToMinutes));
  let candidate = (timeToMinutes(times[times.length - 1] ?? "06:00") + 120) % 1440;
  for (let i = 0; i < 24 && taken.has(candidate); i++) candidate = (candidate + 60) % 1440;
  // Unusual manually entered minute patterns can occupy all same-minute slots.
  while (taken.has(candidate)) candidate = (candidate + 1) % 1440;
  return minutesToTime(candidate);
}
