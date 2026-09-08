/**
 * Shared chart interpretation — the ONE source both the screen-reader summary
 * and the visible missing-data note read from (TS-PROG-A11Y-001 / §19).
 *
 * Everything here restates what the backend read model already says; nothing
 * interpolates, averages, fills, or interprets health. The contract (PD-13,
 * resolved from `ProgressSeriesPoint.value: number | null` — the backend emits
 * null-valued points deliberately, and the fixtures hold a real `0` and a
 * `null` on the same day of the same chart):
 *
 *   value = 0    → a real zero. Drawn as a point; never "missing".
 *   value = null → no usable numeric value for that day. A gap. Never drawn
 *                  as zero, never bridged (the renderers' `buildPath` lifts the
 *                  pen; `buildChartViewModel` maps null/non-finite → null).
 *
 * What a null does NOT claim is *why* the day has no value (not recorded vs
 * device off vs not applicable) — the contract has no such distinction, so the
 * words here say «بدون داده» and never a cause.
 *
 * Trend direction (§20/§21) is pure arithmetic restatement of the plotted
 * values — first vs last finite point of a series, chronological, no smoothing
 * threshold, no minimum beyond two points, and only ever described as movement
 * of the VALUES (صعودی/نزولی), never of health (بهبود is not our word to say).
 * With fewer than two finite points the direction is `null`: insufficient data
 * is never flattened into "stable".
 */

import { toPersianDigits } from "@/src/utils/digits";
import { formatSummaryValue } from "./progressFormat";
import type { ChartViewModel } from "./progressChartModel";

export type ChartTrendDirection = "up" | "down" | "flat";

export type SeriesEndpoints = {
  id: string;
  label: string;
  /** Chronologically first finite value, or null when the series has none. */
  first: number | null;
  /** Chronologically last finite value, or null when the series has none. */
  last: number | null;
};

export type ChartInsight = {
  /** Days in the window where at least one series carries a value. */
  daysWithData: number;
  /**
   * Days in the window where NO series has a value («بدون داده» days). A day
   * with a real zero in any series is NOT missing — zero is data.
   */
  missingDays: number;
  /** Per-series chronological endpoints (order-independent of draw direction). */
  seriesEndpoints: SeriesEndpoints[];
  /**
   * Direction of the (single-series) chart's values, or null for multi-series
   * charts and for any series with fewer than two finite points.
   */
  direction: ChartTrendDirection | null;
};

/**
 * Reads the same view-model the renderers draw, so what a screen reader says
 * can never drift from what the eye sees.
 */
export function buildChartInsight(model: ChartViewModel): ChartInsight {
  // `model.categories` is in DRAW order (mirrored for RTL). Chronology is
  // recovered from the day keys themselves (`YYYY-MM-DD` sorts as time —
  // the same order `collectCategories` filled the axis in), so the insight
  // can never disagree with the model over which end is "first".
  const chronologicalIndexes = model.categories
    .map((day, index) => ({ day, index }))
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
    .map((entry) => entry.index);

  const seriesEndpoints: SeriesEndpoints[] = model.series.map((series) => {
    let first: number | null = null;
    let last: number | null = null;
    let finiteCount = 0;
    for (const index of chronologicalIndexes) {
      const value = series.values[index];
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      if (first === null) first = value;
      last = value;
      finiteCount += 1;
    }
    // A single observation has no direction: first===last of one point is not
    // "unchanged", it is simply all the data there is. §21 — no forced stable.
    return {
      id: series.id,
      label: series.label,
      first: finiteCount >= 2 ? first : null,
      last: finiteCount >= 2 ? last : null,
    };
  });

  let missingDays = 0;
  for (let index = 0; index < model.categories.length; index += 1) {
    const hasValue = model.series.some((series) => {
      const value = series.values[index];
      return typeof value === "number" && Number.isFinite(value);
    });
    if (!hasValue) missingDays += 1;
  }
  const daysWithData = model.categories.length - missingDays;

  let trend: ChartTrendDirection | null = null;
  if (seriesEndpoints.length === 1) {
    const { first, last } = seriesEndpoints[0];
    if (first !== null && last !== null) {
      trend = first < last ? "up" : first > last ? "down" : "flat";
    }
  }

  return { daysWithData, missingDays, seriesEndpoints, direction: trend };
}

const DIRECTION_LABELS: Record<ChartTrendDirection, string> = {
  up: "صعودی",
  down: "نزولی",
  flat: "بدون تغییر",
};

/**
 * Persian screen-reader summary for one chart card — generated from the same
 * insight the visual layer uses. Structure (real data only):
 *   «{title}، {period}؛ {count} ثبت؛ {N} روز بدون داده؛ روند از X به Y صعودی.»
 */
export function chartAccessibilitySummary(
  model: ChartViewModel,
  insight: ChartInsight,
  options: { title: string; periodLabel?: string | null },
): string {
  const parts: string[] = [options.title];
  if (options.periodLabel) parts.push(options.periodLabel);

  if (insight.daysWithData > 0) {
    parts.push(`${toPersianDigits(insight.daysWithData)} روز دارای داده`);
  } else {
    parts.push("بدون داده در این بازه");
    return `${parts.join("، ")}.`;
  }

  if (insight.missingDays > 0) {
    parts.push(
      insight.missingDays === 1
        ? "۱ روز بدون داده"
        : `${toPersianDigits(insight.missingDays)} روز بدون داده`,
    );
  }

  if (insight.direction && insight.seriesEndpoints.length === 1) {
    const { first, last } = insight.seriesEndpoints[0];
    if (first !== null && last !== null) {
      parts.push(
        insight.direction === "flat"
          ? `روند بدون تغییر (${formatSummaryValue(last)})`
          : `روند ${DIRECTION_LABELS[insight.direction]} از ${formatSummaryValue(first)} به ${formatSummaryValue(last)}`,
      );
    }
  }

  return `${parts.join("؛ ")}.`;
}

/** The restrained visible note for missing days («۱ روز بدون داده»). */
export function missingDaysLabel(insight: ChartInsight): string | null {
  if (insight.missingDays <= 0) return null;
  return insight.missingDays === 1
    ? "۱ روز بدون داده"
    : `${toPersianDigits(insight.missingDays)} روز بدون داده`;
}
