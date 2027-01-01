/**
 * Pure marker computations for the Today header calendar sheet (FEAT-002
 * T-12 / D-3). Every marker is derived from data the server already
 * returned — streak days from `/reminders/performance`, appointment days
 * from `/booking/mine`, run-out days from the per-medication inventory
 * reads. Nothing here invents a day the inputs do not support.
 */
import { formatLocalDateKey } from "@/src/shared/calendar/localDate";
import type { ReminderPerformance } from "@/src/lib/api/endpoints/reminder";
import type { BookingDto } from "@/src/lib/api/endpoints/booking";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Successful days under the backend streak rule (FEAT-002 D-1): a day
 * counts when it had tasks, at least one was completed, and none was
 * missed or skipped.
 */
export function successfulDayKeys(
  performance: readonly ReminderPerformance[],
): Set<string> {
  const keys = new Set<string>();
  for (const day of performance) {
    if (
      day.total > 0 &&
      day.completed > 0 &&
      day.missed === 0 &&
      day.skipped === 0
    ) {
      keys.add(day.date);
    }
  }
  return keys;
}

/** The actionable instant of a booking, mirroring the appointments section. */
function bookingInstantKey(booking: BookingDto): string | null {
  const snapshotStart =
    typeof booking.pricing_snapshot?.starts_at === "string"
      ? booking.pricing_snapshot.starts_at
      : null;
  const raw =
    booking.starts_at ??
    booking.slot_starts_at ??
    snapshotStart ??
    booking.confirmed_at ??
    booking.created_at ??
    null;
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return formatLocalDateKey(date);
}

export function appointmentDayKeys(
  bookings: readonly BookingDto[],
): Set<string> {
  const keys = new Set<string>();
  for (const booking of bookings) {
    if (booking.status === "CANCELLED") continue;
    const key = bookingInstantKey(booking);
    if (key) keys.add(key);
  }
  return keys;
}

/**
 * The day a medication runs out: starting at `from`, each day consumes
 * `dosesPerDay` units, so the stock reaches zero after
 * `floor(remaining / dosesPerDay)` further days. Returns that day's key.
 */
export function runoutDayKeyFor(
  remaining: number,
  dosesPerDay: number,
  from: Date,
): string {
  const perDay = dosesPerDay > 0 ? dosesPerDay : 1;
  const daysLeft = Math.max(0, Math.floor(remaining / perDay));
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return formatLocalDateKey(new Date(start.getTime() + daysLeft * DAY_MS));
}
