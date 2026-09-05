/**
 * Chart view-model for the Progress dashboard.
 *
 * Everything numeric comes from the backend read model (`ProgressChart`): this
 * module only re-shapes it for drawing — it never aggregates, averages or
 * interprets a health value. The one exception is axis bookkeeping (domain,
 * tick count, x order), which is a rendering concern.
 *
 * RTL: `direction === "rtl"` puts the oldest day on the right and the newest on
 * the left, which is how a Persian reader scans a time axis. The data itself is
 * identical, so a screenshot and a PDF agree on values, only the axis mirrors.
 */

import {
  convertToDisplayUnit,
  measurementKindForUnit,
  unitLabel,
  type MeasurementUnits,
} from "@/src/lib/settings/measurementUnits";
import type {
  ProgressChart,
  ProgressChartAxis,
  ProgressLabeledValue,
  ProgressSeries,
} from "@/src/lib/api/endpoints/progress";
import { buildDayHeading } from "./progressFormat";

export type ChartDirection = "rtl" | "ltr";

export type ChartAxisTick = {
  /** Index into `categories`. */
  index: number;
  label: string;
};

export type ChartViewModel = {
  type: ProgressChart["type"];
  /** Day keys, already in draw order (left → right). */
  categories: string[];
  categoryLabels: string[];
  axisTicks: ChartAxisTick[];
  series: {
    id: string;
    label: string;
    /** Index-aligned with `categories`; null = no measurement that day. */
    values: Array<number | null>;
    colorIndex: number;
  }[];
  yMin: number;
  yMax: number;
  /** Nice, rounded domain used for drawing (includes headroom). */
  drawMin: number;
  drawMax: number;
  unit: string | null;
  reference: NonNullable<ProgressChartAxis["reference"]> | null;
  /** For `distribution` cards (categorical data). */
  values: Array<ProgressLabeledValue & { percent: number }>;
  totals: number;
  /** `progress` cards (adherence-style percentage gauges). */
  percent: number | null;
  /** Points that actually carry a value — the empty-state check. */
  pointCount: number;
};

const DAY_MS = 86_400_000;

/** Ordinal day number, used only to size the axis (never to interpret a value). */
function dayNumber(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  // Pure calendar arithmetic on UTC midnight, so a device timezone can neither
  // add nor drop a column. (Dividing by the length of a day twice here collapses
  // every window to a single column.)
  return Math.round(Date.UTC(y, (m || 1) - 1, d || 1) / DAY_MS);
}

/** Contiguous day keys from the first to the last point seen in the series. */
function collectCategories(series: ProgressSeries[] | undefined): string[] {
  const keys = new Set<string>();
  for (const s of series ?? []) {
    for (const point of s.points) {
      if (point.day_key) keys.add(point.day_key);
    }
  }
  const sorted = [...keys].sort();
  if (sorted.length < 2) return sorted;

  const filled: string[] = [];
  const start = dayNumber(sorted[0]);
  const end = dayNumber(sorted[sorted.length - 1]);
  // Guard against a pathological window (a year of days is 366 cells).
  const span = Math.min(end - start + 1, 400);
  const base = new Date(`${sorted[0]}T00:00:00Z`);
  for (let i = 0; i < span; i += 1) {
    filled.push(base.toISOString().slice(0, 10));
    base.setUTCDate(base.getUTCDate() + 1);
  }
  return filled;
}

function niceDomain(min: number, max: number): { drawMin: number; drawMax: number } {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { drawMin: 0, drawMax: 1 };
  }
  if (min === max) {
    const pad = Math.abs(min) > 1 ? Math.abs(min) * 0.1 : 1;
    return { drawMin: min - pad, drawMax: max + pad };
  }
  const span = max - min;
  const headroom = span * 0.12;
  return { drawMin: Math.max(0, min - headroom), drawMax: max + headroom };
}

function shortDayLabel(dayKey: string): string {
  return buildDayHeading(dayKey).date.split("/")[0];
}

/**
 * Axis labels: at most 6, spread over the range, always including the last
 * column. `categories` is already in draw order (mirrored for RTL), so the
 * tick indexes need no extra flipping — flipping twice would put the newest day
 * back on the right.
 */
const MAX_AXIS_TICKS = 6;

/**
 * Evenly spaced labels, at most `MAX_AXIS_TICKS`, always including the last
 * column. Indexes are taken by stride over the *wanted* count rather than by a
 * step over the categories, so appending the final day can never push the list
 * past the cap (a 7th label overflows the card and is clipped by the layout).
 */
function buildTicks(categories: string[]): ChartAxisTick[] {
  if (!categories.length) return [];
  const last = categories.length - 1;
  const wanted = Math.min(MAX_AXIS_TICKS, categories.length);
  if (wanted === 1) return [{ index: 0, label: shortDayLabel(categories[0]) }];

  const indexes = new Set<number>();
  for (let tick = 0; tick < wanted; tick += 1) {
    indexes.add(Math.round((tick * last) / (wanted - 1)));
  }
  return [...indexes]
    .sort((a, b) => a - b)
    .map((index) => ({ index, label: shortDayLabel(categories[index]) }));
}

/**
 * Which unit the numbers are printed in.
 *
 * A chart is converted here, once, rather than at each label: converting the
 * series but not the domain would draw a line in pounds against a kilogram axis.
 * `display` is optional because a chart of `mmHg` or `°C` has nothing to convert,
 * and an unknown unit is left exactly as stored — relabelling clinical data is
 * worse than not converting it.
 */
export function measurementDisplayFor(
  chart: ProgressChart,
  units?: MeasurementUnits,
): { convert: (value: number) => number; unit: string } | null {
  if (!units) return null;
  const kind = measurementKindForUnit(rawChartUnit(chart));
  return kind
    ? {
        convert: (value: number) => convertToDisplayUnit(value, kind, units),
        unit: unitLabel(units, kind),
      }
    : null;
}

/** The summary line beside a chart, in the same unit as the chart itself. */
export function chartSummaryDisplay(
  chart: ProgressChart,
  units?: MeasurementUnits,
): { value: number | null | undefined; unit: string | null } {
  const display = measurementDisplayFor(chart, units);
  const summary = chart.summary;
  if (!display || typeof summary?.value !== "number") {
    return { value: summary?.value, unit: summary?.unit ?? null };
  }
  return { value: display.convert(summary.value), unit: display.unit };
}

function rawChartUnit(chart: ProgressChart): string | null {
  return chart.axis?.unit ?? chart.summary?.unit ?? null;
}

export function buildChartViewModel(
  chart: ProgressChart,
  options: { direction?: ChartDirection; display?: MeasurementUnits } = {},
): ChartViewModel {
  const direction = options.direction ?? "ltr";
  const display = measurementDisplayFor(chart, options.display);
  const draw = (value: number) => (display ? display.convert(value) : value);
  const ordered = (keys: string[]) => (direction === "rtl" ? [...keys].reverse() : keys);

  const categories = ordered(collectCategories(chart.series));
  const indexByKey = new Map(categories.map((key, index) => [key, index]));

  const series = (chart.series ?? []).map((entry, colorIndex) => {
    const values: Array<number | null> = new Array(categories.length).fill(null);
    for (const point of entry.points) {
      const index = indexByKey.get(point.day_key);
      // Non-finite values are dropped to `null` so renderers draw a gap.
      if (index !== undefined) {
        values[index] = typeof point.value === "number" && Number.isFinite(point.value)
          ? draw(point.value)
          : null;
      }
    }
    return { id: entry.id, label: entry.label, values, colorIndex };
  });

  // Only finite numbers reach the domain: a `NaN`/`Infinity` in the payload (an
  // unfinished measurement, a division by zero upstream) must never turn into a
  // NaN coordinate, so it is treated as "no value" everywhere below.
  const numeric = series
    .flatMap((entry) => entry.values)
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const min = numeric.length ? Math.min(...numeric) : 0;
  const max = numeric.length ? Math.max(...numeric) : 1;

  const isPercent = chart.type === "progress";
  const { drawMin, drawMax } = isPercent
    ? { drawMin: 0, drawMax: 100 }
    : niceDomain(
        chart.axis?.min !== null && chart.axis?.min !== undefined
          ? Math.min(min, draw(chart.axis.min))
          : min,
        chart.axis?.max !== null && chart.axis?.max !== undefined
          ? Math.max(max, draw(chart.axis.max))
          : max,
      );

  const values = (chart.values ?? []).map((item) => ({
    ...item,
    value: Number.isFinite(item.value) ? draw(item.value) : item.value,
  }));
  const totals = values.reduce(
    (sum, item) => sum + (Number.isFinite(item.value) ? item.value : 0),
    0,
  );

  return {
    type: chart.type,
    categories,
    categoryLabels: categories.map(shortDayLabel),
    axisTicks: buildTicks(categories),
    series,
    yMin: min,
    yMax: max,
    drawMin,
    drawMax,
    unit: display ? display.unit : rawChartUnit(chart),
    // The reference band is geometry too: it has to move with the numbers it
    // is compared against, otherwise a "target 70 kg" band sits at 70 lb.
    reference: display
      ? {
          ...((chart.axis?.reference ?? { label: "", min: 0, max: 0 }) as {
            label: string;
            min: number;
            max: number;
          }),
          min: display.convert(Number((chart.axis?.reference as { min?: number })?.min ?? 0)),
          max: display.convert(Number((chart.axis?.reference as { max?: number })?.max ?? 0)),
        }
      : (chart.axis?.reference ?? null),
    values: values.map((item) => ({
      ...item,
      percent: totals > 0 ? Math.round((item.value / totals) * 100) : 0,
    })),
    totals,
    percent: percentOf(chart, isPercent),
    pointCount: numeric.length,
  };
}

/**
 * Gauge fill for a `progress` card, or `null` when there is nothing honest to
 * draw. `Math.round(NaN)` is NaN and an SVG arc of NaN renders as garbage, so a
 * missing/non-finite summary value must degrade to the summary card instead.
 */
function percentOf(chart: ProgressChart, isPercent: boolean): number | null {
  if (!isPercent) return null;
  const raw = chart.summary?.value;
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

/**
 * Which renderer a card gets.
 *
 * The backend *describes* the chart (`type`); the app decides what it can
 * actually draw. An unknown type, or a chart with no drawable point, degrades to
 * the summary card instead of an empty frame.
 */
export function resolveChartRenderer(
  model: ChartViewModel,
): "line" | "area" | "bar" | "stackedBar" | "distribution" | "gauge" | "summary" {
  // `pointCount` only counts finite values, and a `distribution` row can itself
  // carry a non-finite count, so both are filtered before a chart is chosen. A
  // `progress` card has no series at all — its only datum is the summary
  // percentage, which is exactly what `chartIsDrawable` accepts, so honouring it
  // here is what keeps an adherence gauge from degrading to plain text.
  const drawable =
    model.pointCount > 0 ||
    model.values.some((item) => typeof item.value === "number" && Number.isFinite(item.value)) ||
    (model.type === "progress" && typeof model.percent === "number");
  if (!drawable) return "summary";

  switch (model.type) {
    case "line":
      return model.series.length === 1 ? "area" : "line";
    case "bar":
      return "bar";
    case "stacked_bar":
      return "stackedBar";
    case "distribution":
      return "distribution";
    case "progress":
      return typeof model.percent === "number" ? "gauge" : "summary";
    default:
      return "summary";
  }
}

/** Series label for a card's legend row. */
export function legendEntries(model: ChartViewModel): { label: string; colorIndex: number }[] {
  return model.series.map((entry) => ({ label: entry.label, colorIndex: entry.colorIndex }));
}
