/**
 * The Treatment hub's "how is treatment going?" summary.
 *
 * Everything here is *read* from the Progress read model the backend already
 * builds (`GET /progress/aggregate`, the same call the dashboard and the
 * customize screen use). No health metric is computed in the app: the
 * adherence percentage, the dose totals and the per-month counts are the
 * server's own numbers, taken from the chart summaries it publishes. What this
 * file does is pick the fields the treatment hub needs and turn them into
 * Persian text.
 */

import {
  buildDayHeading,
  formatMonthLabelFa,
  formatPersianClock,
  formatSummaryValue,
  progressRangeLabel,
} from "@/src/features/progress/utils/progressFormat";
import type {
  ProgressAggregateResponse,
  ProgressChart,
  ProgressFieldTone,
} from "@/src/lib/api/endpoints/progress";
import { toPersianDigits } from "@/src/utils/digits";

/** Section ids published by the backend medication domain. */
export const ADHERENCE_SECTION_ID = "medication_adherence_progress";
export const DAILY_STATUS_SECTION_ID = "medication_daily_status";

export type ProfileTone = "success" | "error" | "warning" | "info" | "neutral";

export type TreatmentProgressSummary = {
  /** `false` → the hub shows the "nothing recorded yet" state. */
  hasData: boolean;
  /** «۳۰ روز اخیر» — the window the numbers below belong to. */
  windowLabel: string;
  /** «۸۶ ٪» + the server's own label, when that card exists and is visible. */
  adherence: { label: string; value: string } | null;
  /**
   * The published adherence chart itself, handed to the app's own gauge
   * (`progress/components/charts`). The hub draws a visual only when the backend
   * describes a `progress` card — it never builds a percentage of its own.
   */
  adherenceChart: ProgressChart | null;
  /** Dose total for the window, straight from the daily-status summary. */
  doses: { label: string; value: string } | null;
  /** Most recent event the subject has, in their own timezone. */
  lastEntry: {
    title: string;
    when: string;
    /** The event's own status, as the server labelled it («مصرف شد»). */
    status: { label: string; tone: ProgressFieldTone } | null;
  } | null;
  /** Entry counts per Jalali month + the honest comparison with the month before. */
  activity: {
    entries: number;
    monthLabel: string;
    comparison: string | null;
    tone: ProfileTone;
  } | null;
};

function chartFor(
  response: ProgressAggregateResponse,
  sectionId: string,
): ProgressChart | null {
  for (const payload of Object.values(response.tabs ?? {})) {
    const found = payload?.charts?.find(
      (chart) => chart.section_id === sectionId || chart.id === sectionId,
    );
    if (found) return found;
  }
  return null;
}

/** `YYYY-MM` → the month key before it (no Date parsing, no timezone games). */
export function previousMonthKey(monthKey: string): string | null {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return null;
  return month === 1
    ? `${year - 1}-12`
    : `${year}-${String(month - 1).padStart(2, "0")}`;
}

function countOf(
  response: ProgressAggregateResponse,
  monthKey: string,
): number {
  const entry = (response.months ?? []).find(
    (month) => month.month_key === monthKey,
  );
  return entry?.event_count ?? 0;
}

function describeDelta(
  current: number,
  previous: number,
): { comparison: string | null; tone: ProfileTone } {
  if (previous <= 0) {
    return current > 0
      ? { comparison: "در ماه پیش داده‌ای ثبت نشده بود", tone: "neutral" }
      : { comparison: null, tone: "neutral" };
  }

  const percent = Math.round(((current - previous) / previous) * 100);
  if (percent === 0) return { comparison: "مثل ماه پیش", tone: "neutral" };
  if (percent > 0) {
    return {
      comparison: `${toPersianDigits(percent)}٪ بیشتر از ماه پیش`,
      tone: "success",
    };
  }
  return {
    comparison: `${toPersianDigits(Math.abs(percent))}٪ کمتر از ماه پیش`,
    tone: "warning",
  };
}

function lastEventOf(response: ProgressAggregateResponse) {
  type Best = {
    title: string;
    at: string;
    day_key: string;
    time: string;
    status: { label: string; tone: ProgressFieldTone } | null;
  };
  let best: Best | null = null;

  for (const payload of Object.values(response.tabs ?? {})) {
    // `days` and `events` come newest-first from the backend, so the first
    // entry of the first non-empty tab is that tab's latest record.
    const event = payload?.days?.[0]?.events?.[0];
    if (!event) continue;
    if (!best || event.at > best.at) {
      best = {
        title: event.title,
        at: event.at,
        day_key: event.day_key,
        time: event.time,
        status: event.status
          ? { label: event.status.label, tone: event.status.tone }
          : null,
      };
    }
  }

  return best;
}

/**
 * Turn the aggregate response into what the hub renders. `null` means "there is
 * nothing to render yet" (no request result), which the caller shows as loading
 * or as an error — never as zeroes.
 */
export function buildTreatmentProgressSummary(
  response: ProgressAggregateResponse | undefined,
): TreatmentProgressSummary | null {
  if (!response) return null;

  const tabs = response.tabs ?? {};
  const eventCount = Object.values(tabs).reduce(
    (total, payload) => total + (payload?.event_count ?? 0),
    0,
  );

  const adherenceChart = chartFor(response, ADHERENCE_SECTION_ID);
  const adherenceValue = adherenceChart?.summary?.value;
  const adherence =
    adherenceChart && typeof adherenceValue === "number"
      ? {
          label: adherenceChart.summary.label || adherenceChart.title,
          value: formatSummaryValue(adherenceValue, adherenceChart.summary.unit ?? "٪"),
        }
      : null;


  const dosesChart = chartFor(response, DAILY_STATUS_SECTION_ID);
  const dosesValue = dosesChart?.summary?.value;
  const doses =
    dosesChart && typeof dosesValue === "number" && dosesValue > 0
      ? {
          label: dosesChart.summary.label || "دوز",
          value: formatSummaryValue(dosesValue, dosesChart.summary.unit),
        }
      : null;

  const last = lastEventOf(response);
  const heading = last ? buildDayHeading(last.day_key) : null;
  const lastEntry =
    last && heading
      ? {
          title: last.title,
          // The relative word when there is one («دیروز»), otherwise the day the
          // dashboard would print for it — a numeric «۲۰/۲/۰۵» in a sentence about
          // someone's medication is something to decode, not to read.
          when: `${heading.relative ?? heading.accessible} · ${formatPersianClock(last.time)}`,
          status: last.status,
        }
      : null;

  const currentKey = response.range?.to_day_key?.slice(0, 7) ?? "";
  const currentCount = currentKey ? countOf(response, currentKey) : 0;
  const previousKey = currentKey ? previousMonthKey(currentKey) : null;
  const previousCount = previousKey ? countOf(response, previousKey) : 0;
  const delta = describeDelta(currentCount, previousCount);
  const activity = currentKey
    ? {
        entries: currentCount,
        monthLabel: formatMonthLabelFa(currentKey),
        comparison: delta.comparison,
        tone: delta.tone,
      }
    : null;

  return {
    hasData: eventCount > 0,
    windowLabel: progressRangeLabel(response.range?.range ?? ""),
    adherence,
    adherenceChart:
      adherenceChart && typeof adherenceValue === "number" ? adherenceChart : null,
    doses,
    lastEntry,
    activity,
  };
}
