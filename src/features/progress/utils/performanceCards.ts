/**
 * Pure mapping from the backend's day-grouped events to Performance cards.
 *
 * Every displayed value, date and trend point comes from a real event: no
 * placeholder `durationMinutes`, no decorative 12-month bars, no fabricated
 * mini-trend. A metric with fewer than two numeric readings has no trend line.
 */

import type {
  ProgressDayGroup,
  ProgressEvent,
} from "@/src/lib/api/endpoints/progress";
import { formatJalaliDayFa } from "@/src/shared/calendar/jalaliDate";
import { toLatinDigits, toPersianDigits } from "@/src/utils/digits";

export interface MeasurementCardData {
  id: string;
  title: string;
  timeframe: string;
  values: Array<{ label: string }>;
  dateLabel: string;
  unitCode?: string;
  currentValue?: string;
  isSyncedWithHealthApp?: boolean;
  trendPoints?: Array<{ x: number; y: number }>;
}

export interface ActivityCardData {
  id: string;
  title: string;
  timeframe: string;
  mainValue: string;
  subCaption?: string;
  isSyncedWithHealthApp?: boolean;
  chartType?: "12_months" | "30_days" | "7_days";
}

type DatedEvent = { dayKey: string; time: string; event: ProgressEvent };

function flattenChronologically(days: ProgressDayGroup[]): DatedEvent[] {
  return days
    .flatMap((group) =>
      group.events.map((event) => ({
        dayKey: group.day_key,
        time: event.time,
        event,
      })),
    )
    .sort((a, b) =>
      `${a.dayKey} ${a.time}`.localeCompare(`${b.dayKey} ${b.time}`),
    );
}

function groupByTitle(entries: DatedEvent[]): Map<string, DatedEvent[]> {
  const byTitle = new Map<string, DatedEvent[]>();
  for (const entry of entries) {
    const title = entry.event.title.trim();
    if (!title) continue;
    const list = byTitle.get(title);
    if (list) list.push(entry);
    else byTitle.set(title, [entry]);
  }
  return byTitle;
}

function parseNumericValue(raw: string | undefined): number | null {
  if (typeof raw !== "string") return null;
  const cleaned = toLatinDigits(raw).replace(/[^\d.,-]/g, "").replace(",", ".");
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

/** Real trend points (0..100 x, 4..46 y) from a metric's numeric readings. */
export function buildRealTrend(
  entries: DatedEvent[],
): Array<{ x: number; y: number }> | undefined {
  const values = entries
    .map((entry) => parseNumericValue(entry.event.fields[0]?.value))
    .filter((value): value is number => value !== null);
  if (values.length < 2) return undefined;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  return values.map((value, index) => ({
    x: Math.round((index / (values.length - 1)) * 100),
    y:
      span === 0
        ? 24
        : Math.round(46 - ((value - min) / span) * 36),
  }));
}

export function buildMeasurementCards(
  days: ProgressDayGroup[],
): MeasurementCardData[] {
  const entries = flattenChronologically(days);
  const groups = groupByTitle(entries);

  return [...groups.entries()]
    .map(([title, records]) => {
      const latest = records[records.length - 1];
      const values = latest.event.fields.map((field) => ({
        label: `${field.value} ${field.label}`.trim(),
      }));
      return {
        id: latest.event.id,
        title,
        timeframe: "آخرین ثبت",
        values: values.length ? values : [{ label: title }],
        dateLabel:
          formatJalaliDayFa(latest.dayKey) ?? latest.dayKey,
        currentValue: values.map((v) => v.label).join(" - "),
        trendPoints: buildRealTrend(records),
        sortKey: `${latest.dayKey} ${latest.time}`,
      };
    })
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
    .map(({ sortKey: _sortKey, ...card }) => card);
}

export function buildActivityCards(
  days: ProgressDayGroup[],
): ActivityCardData[] {
  const entries = flattenChronologically(days);
  const groups = groupByTitle(entries);

  return [...groups.entries()]
    .map(([title, records]) => {
      const latest = records[records.length - 1];
      const dateFa = formatJalaliDayFa(latest.dayKey) ?? latest.dayKey;
      return {
        id: latest.event.id,
        title,
        timeframe: "آخرین ثبت",
        mainValue:
          latest.event.fields[0]?.value ||
          latest.event.status?.label ||
          "ثبت‌شده",
        subCaption: `${dateFa}${latest.time ? ` · ${toPersianDigits(latest.time)}` : ""}`,
        sortKey: `${latest.dayKey} ${latest.time}`,
      };
    })
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey))
    .map(({ sortKey: _sortKey, ...card }) => card);
}
