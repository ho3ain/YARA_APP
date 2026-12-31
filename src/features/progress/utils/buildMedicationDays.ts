/**
 * Pure derivation of the 7-day medication status strip on the Progress screen.
 *
 * Contract (mirrors `YARA_BACKEND/src/modules/progress/utils/timezone.util.ts`):
 *  - every day key is a subject-local Gregorian `YYYY-MM-DD` supplied by the
 *    backend (`range.from_day_key` / `to_day_key`, and `event.day_key`);
 *  - no `Date.toISOString()` on local midnight and no server/device UTC day
 *    substitution: day arithmetic uses a UTC-noon anchor and Jalali weekday
 *    labels are computed by pure calendar conversion;
 *  - adherence event statuses from the backend are lower-case (`taken`,
 *    `late`, `missed`, `skipped`, `pending`), while live Today occurrences are
 *    upper-case (`COMPLETED`, `SKIPPED`, `MISSED`, `DUE`);
 *  - a day with several doses resolves to `taken` if any dose was taken,
 *    otherwise `missed` if any dose was missed/skipped, otherwise pending/empty.
 */

import type {
  ProgressDayGroup,
  ProgressEvent,
} from "@/src/lib/api/endpoints/progress";
import {
  getJalaliWeekdayIndex,
  isoDateToCalendarDate,
} from "@/src/shared/calendar/jalaliDate";

export type MedicationDayStatus = "taken" | "missed" | "pending" | "empty";

export interface MedicationDayStatusPoint {
  dayKey: string;
  dayLabel: string;
  isToday: boolean;
  status: MedicationDayStatus;
}

const PERSIAN_WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
const DAY_MS = 24 * 60 * 60 * 1000;

/** Saturday-first short Persian weekday derived purely from a `YYYY-MM-DD` key. */
export function weekdayShortLabelFa(dayKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) return "";
  const { year, month, day } = isoDateToCalendarDate(dayKey);
  return PERSIAN_WEEKDAYS_SHORT[getJalaliWeekdayIndex(year, month, day)] ?? "";
}

/** Enumerate `count` day keys ending at `toDayKey` (inclusive), oldest first. */
export function medicationDayKeys(
  toDayKey: string,
  count = 7,
  fromDayKey?: string,
): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(toDayKey) || count <= 0) return [];
  // Noon UTC: adding/subtracting whole days cannot cross a calendar boundary
  // in any supported IANA timezone (max offset ±14h).
  const end = Date.parse(`${toDayKey}T12:00:00Z`);
  if (Number.isNaN(end)) return [];

  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(new Date(end - i * DAY_MS).toISOString().slice(0, 10));
  }
  return fromDayKey
    ? keys.filter((key) => key >= fromDayKey)
    : keys;
}

/** Backend `medication_adherence` status → dot status. */
export function adherenceToDotStatus(status?: {
  code?: string | null;
  tone?: string | null;
}): "taken" | "missed" | null {
  const code = String(status?.code ?? "").trim().toLowerCase();
  if (code === "taken" || code === "late" || code === "completed") {
    return "taken";
  }
  if (code === "missed" || code === "skipped") {
    return "missed";
  }
  // Tone is only a fallback when the code is absent: `skipped` has a neutral
  // tone and `late` a warning tone, so code must be checked first.
  if (!code) {
    if (status?.tone === "positive" || status?.tone === "warning") return "taken";
    if (status?.tone === "danger") return "missed";
  }
  return null;
}

/** Live `reminder_occurrences` status → dot status. */
export function occurrenceToDotStatus(status?: string | null): "taken" | "missed" | null {
  const upper = String(status ?? "").trim().toUpperCase();
  if (upper === "COMPLETED" || upper === "TAKEN") return "taken";
  if (upper === "SKIPPED" || upper === "MISSED") return "missed";
  return null;
}

function normalizeName(value: string | null | undefined): string {
  return String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

/** Match a backend dose event to one patient medication without name-substring collisions. */
export function matchesMedicationEvent(
  event: Pick<
    ProgressEvent,
    "id" | "title" | "fields" | "patient_medication_id"
  >,
  pmId: string,
  pmName: string,
): boolean {
  // Authoritative binding from the backend read model (works even when the
  // patient renamed the medication); legacy payloads fall back to id/title.
  if (pmId && event.patient_medication_id === pmId) return true;
  if (pmId && pmId.length >= 8 && event.id.includes(pmId)) return true;

  const title = normalizeName(event.title);
  const name = normalizeName(pmName);
  if (!title || !name) return false;

  // Exact normalized name only: substring matching let «متفورمین» falsely
  // match «متفورمین ۵۰۰» (and «آسپرین» match «آسپرین ۸۱»). Authoritative
  // matching uses `patient_medication_id` above.
  return title === name;
}

export interface LiveMedicationOccurrence {
  reminder_id?: string | null;
  status?: string | null;
  reminder?: {
    entity_id?: string | null;
    title?: string | null;
    patient_medication?: { patient_medication_id?: string | null } | null;
  } | null;
}

export function matchesMedicationOccurrence(
  occurrence: LiveMedicationOccurrence,
  pmId: string,
  pmName: string,
): boolean {
  const entityId =
    occurrence.reminder?.entity_id ??
    occurrence.reminder?.patient_medication?.patient_medication_id;
  if (pmId && (entityId === pmId || occurrence.reminder_id === pmId)) return true;
  const name = normalizeName(pmName);
  const title = normalizeName(occurrence.reminder?.title);
  if (!name || !title) return false;
  return title === name;
}

function resolveDayStatus(
  statuses: Array<"taken" | "missed" | null>,
  fallback: MedicationDayStatus,
): MedicationDayStatus {
  if (statuses.includes("taken")) return "taken";
  if (statuses.includes("missed")) return "missed";
  return fallback;
}

export function buildMedicationDays(input: {
  /** Ascending day keys ending on the subject's today. */
  dayKeys: string[];
  todayDayKey: string;
  pmId: string;
  pmName: string;
  adherenceDays: ProgressDayGroup[];
  todayOccurrences: LiveMedicationOccurrence[];
}): MedicationDayStatusPoint[] {
  const { dayKeys, todayDayKey, pmId, pmName, adherenceDays, todayOccurrences } =
    input;
  const groupsByDay = new Map(
    adherenceDays.map((group) => [group.day_key, group]),
  );

  return dayKeys.map((dayKey) => {
    const isToday = dayKey === todayDayKey;
    const fallback: MedicationDayStatus = isToday ? "pending" : "empty";
    const statuses: Array<"taken" | "missed" | null> = [];

    const dayGroup = groupsByDay.get(dayKey);
    for (const event of dayGroup?.events ?? []) {
      if (matchesMedicationEvent(event, pmId, pmName)) {
        statuses.push(adherenceToDotStatus(event.status));
      }
    }

    if (isToday) {
      for (const occurrence of todayOccurrences) {
        if (matchesMedicationOccurrence(occurrence, pmId, pmName)) {
          statuses.push(occurrenceToDotStatus(occurrence.status));
        }
      }
    }

    return {
      dayKey,
      dayLabel: weekdayShortLabelFa(dayKey),
      isToday,
      status: resolveDayStatus(statuses, fallback),
    };
  });
}
