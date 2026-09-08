import { parseTimeOrNull } from "./timeAdapter";
import type {
  ReminderPattern,
  TimeString,
} from "../types/pattern.types";
import type {
  ReminderDraft,
  ReminderPatternType,
  ReminderSchedule,
  TimeOfDay,
} from "../../types/reminderDraft.types";

/**
 * PD-03 — the draft⇄form pattern mapping that was missing since Phase 1.
 *
 * The reminder draft stores a pattern *name* plus a structured
 * {@link ReminderSchedule}; the pattern forms edit a structured
 * {@link ReminderPattern}. This module is the single conversion point
 * between the two representations — nothing here invents schedule
 * semantics, it only moves values between the two existing contracts.
 */

/** `TimeOfDay` → canonical `"HH:mm"` (24h). */
export function timeOfDayToTimeString(time?: TimeOfDay): TimeString | null {
  if (!time) return null;
  const { hour, minute } = time;
  if (
    !Number.isFinite(hour) ||
    !Number.isFinite(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Canonical `"HH:mm"` → `TimeOfDay`; `null` for unparsable input. */
export function timeStringToTimeOfDay(time?: TimeString): TimeOfDay | null {
  return parseTimeOrNull(time);
}

/**
 * Form-level seed times. These are *editing affordances* (the same convention
 * the existing `TwiceDailyForm` established with 08:00/20:00), not clinical
 * defaults: whatever ends up in the draft is always shown verbatim on the
 * review screen before anything is saved.
 */
export const SEED_MORNING_TIME: TimeString = "08:00";
export const SEED_EVENING_TIME: TimeString = "20:00";

/**
 * Draft → structured form pattern.
 *
 * Returns `null` for patterns the shared submit contracts cannot represent
 * truthfully today (`interval`, `cyclic`, `none`) — those get the honest
 * unavailable state on the Details screen (PD-08; see
 * REMINDERS-IMPLEMENTATION-REPORT.md).
 */
export function draftToFormPattern(
  draft: Pick<ReminderDraft, "pattern" | "schedule">,
): ReminderPattern | null {
  const times = draft.schedule?.times ?? [];
  const firstTime =
    timeOfDayToTimeString(times[0]) ?? SEED_MORNING_TIME;

  switch (draft.pattern) {
    case "onceDaily":
      return { type: "onceDaily", time: firstTime };

    case "twiceDaily":
      return {
        type: "twiceDaily",
        times: [
          timeOfDayToTimeString(times[0]) ?? SEED_MORNING_TIME,
          timeOfDayToTimeString(times[1]) ?? SEED_EVENING_TIME,
        ],
      };

    case "weekly":
      return {
        type: "weekdays",
        weekdays: draft.schedule?.daysOfWeek ?? [],
        time: firstTime,
      };

    default:
      // interval / cyclic / none / undefined — no truthful form mapping yet.
      return null;
  }
}

/**
 * Structured form pattern → draft patch (pattern name + structured schedule).
 * Inverse of {@link draftToFormPattern}; only returns patches for the
 * supported patterns.
 */
export function formPatternToDraftPatch(value: ReminderPattern): {
  pattern: ReminderPatternType;
  schedule: ReminderSchedule;
} | null {
  const toTimeOfDay = (time: TimeString): TimeOfDay | null =>
    timeStringToTimeOfDay(time);

  switch (value.type) {
    case "onceDaily": {
      const time = toTimeOfDay(value.time);
      if (!time) return null;
      return {
        pattern: "onceDaily",
        schedule: { times: [time] },
      };
    }

    case "twiceDaily": {
      const [first, second] = value.times ?? [];
      const t1 = toTimeOfDay(first);
      const t2 = toTimeOfDay(second);
      if (!t1 || !t2) return null;
      return {
        pattern: "twiceDaily",
        schedule: { times: [t1, t2] },
      };
    }

    case "weekdays": {
      const time = toTimeOfDay(value.time);
      if (!time) return null;
      if (!value.weekdays?.length) {
        // No day selected yet — still write the time so the user's progress
        // survives; the weekly validation gate stays closed until a day is
        // chosen.
        return {
          pattern: "weekly",
          schedule: { times: [time] },
        };
      }
      return {
        pattern: "weekly",
        schedule: { times: [time], daysOfWeek: [...value.weekdays] },
      };
    }

    default:
      return null;
  }
}
