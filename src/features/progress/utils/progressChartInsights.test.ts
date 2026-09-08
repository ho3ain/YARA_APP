/**
 * PD-13 data truth — the contract (resolved from `ProgressSeriesPoint.value:
 * number | null` and the fixture holding a real 0 and a null on the SAME day
 * of the same chart):
 *
 *   0    = a real zero — data, drawn, never "missing".
 *   null = no usable value — a gap, never drawn, never bridged, never counted
 *          as data, and never given a cause the contract does not define.
 *
 * These tests lock that distinction at the interpretation layer, plus the
 * trend rule: first→last finite values of a single series, chronological
 * regardless of draw direction, `null` (never "stable") with <2 finite points.
 */
import { buildChartViewModel } from "./progressChartModel";
import {
  buildChartInsight,
  chartAccessibilitySummary,
  missingDaysLabel,
} from "./progressChartInsights";
import type { ProgressChart } from "@/src/lib/api/endpoints/progress";

function chartOf(points: { day_key: string; value: number | null }[]): ProgressChart {
  return {
    id: "w",
    section_id: "w",
    title: "وزن",
    type: "line",
    summary: { label: "میانگین", value: 70, unit: "kg" },
    series: [{ id: "weight", label: "وزن", color_key: "primary", points }],
    empty: false,
  };
}

describe("PD-13 — zero vs missing", () => {
  it("a real zero stays zero: it is data, never a missing day", () => {
    const model = buildChartViewModel(
      chartOf([
        { day_key: "2026-05-09", value: 2 },
        { day_key: "2026-05-10", value: 0 },
      ]),
    );
    const insight = buildChartInsight(model);
    expect(insight.daysWithData).toBe(2);
    expect(insight.missingDays).toBe(0);
    expect(missingDaysLabel(insight)).toBeNull();
    // The zero is still in the values the renderer draws.
    expect(model.series[0].values).toContain(0);
  });

  it("a null stays missing: it is never a value and never bridged", () => {
    const model = buildChartViewModel(
      chartOf([
        { day_key: "2026-05-09", value: 70 },
        { day_key: "2026-05-10", value: null },
        { day_key: "2026-05-11", value: 71 },
      ]),
    );
    const insight = buildChartInsight(model);
    expect(insight.missingDays).toBe(1);
    expect(insight.daysWithData).toBe(2);
    expect(missingDaysLabel(insight)).toBe("۱ روز بدون داده");
    // The gap is still a gap in the draw data — not interpolated, not zeroed.
    expect(model.series[0].values[1]).toBeNull();
  });

  it("a real zero and a null on the same day of the same chart are told apart", () => {
    // The exact fixture contract: taken=null, missed=0 on 2026-05-11.
    const chart: ProgressChart = {
      id: "d",
      section_id: "d",
      title: "وضعیت روزانهٔ داروها",
      type: "stacked_bar",
      summary: { label: "رویداد", value: 3 },
      series: [
        {
          id: "taken",
          label: "مصرف‌شده",
          color_key: "success",
          points: [
            { day_key: "2026-05-09", value: 2 },
            { day_key: "2026-05-10", value: 1 },
            { day_key: "2026-05-11", value: null },
          ],
        },
        {
          id: "missed",
          label: "فراموش‌شده",
          color_key: "danger",
          points: [
            { day_key: "2026-05-09", value: 0 },
            { day_key: "2026-05-10", value: 1 },
            { day_key: "2026-05-11", value: 0 },
          ],
        },
      ],
      empty: false,
    };
    const insight = buildChartInsight(buildChartViewModel(chart));
    // The day has data (a real zero) → the whole-day note must not fire…
    expect(insight.missingDays).toBe(0);
    // …while the null in the "taken" series stays null: its last finite value
    // is day 10's (the day-11 cell is the gap), and "missed" ends on its real 0.
    expect(insight.seriesEndpoints[0]).toEqual({
      id: "taken",
      label: "مصرف‌شده",
      first: 2,
      last: 1,
    });
    expect(insight.seriesEndpoints[1]).toEqual({
      id: "missed",
      label: "فراموش‌شده",
      first: 0,
      last: 0,
    });
  });

  it("a day where NO series has a value is the chart's missing day", () => {
    const chart: ProgressChart = {
      id: "d2",
      section_id: "d2",
      title: "دو سری",
      type: "line",
      summary: { label: "میانگین", value: null },
      series: [
        {
          id: "a",
          label: "الف",
          color_key: "primary",
          points: [
            { day_key: "2026-05-09", value: 10 },
            { day_key: "2026-05-11", value: null },
          ],
        },
        {
          id: "b",
          label: "ب",
          color_key: "accent",
          points: [
            { day_key: "2026-05-09", value: 20 },
            { day_key: "2026-05-11", value: null },
          ],
        },
      ],
      empty: false,
    };
    const model = buildChartViewModel(chart);
    // The axis spans 09→11 (contiguous); 10 and 11 have no values at all.
    expect(model.categories.length).toBe(3);
    const insight = buildChartInsight(model);
    expect(insight.missingDays).toBe(2);
    expect(insight.daysWithData).toBe(1);
  });
});

describe("PD-13 — trend direction from real data only", () => {
  it("first→last finite values decide up/down", () => {
    const up = buildChartInsight(
      buildChartViewModel(chartOf([{ day_key: "2026-05-09", value: 70 }, { day_key: "2026-05-11", value: 74 }])),
    );
    expect(up.direction).toBe("up");
    const down = buildChartInsight(
      buildChartViewModel(chartOf([{ day_key: "2026-05-09", value: 74 }, { day_key: "2026-05-11", value: 70 }])),
    );
    expect(down.direction).toBe("down");
  });

  it("two equal endpoints are flat — two real values, honestly unchanged", () => {
    const flat = buildChartInsight(
      buildChartViewModel(chartOf([{ day_key: "2026-05-09", value: 70 }, { day_key: "2026-05-11", value: 70 }])),
    );
    expect(flat.direction).toBe("flat");
  });

  it("fewer than two finite points is null — never a forced stable", () => {
    const none = buildChartInsight(buildChartViewModel(chartOf([{ day_key: "2026-05-09", value: null }])));
    expect(none.direction).toBeNull();
    const single = buildChartInsight(
      buildChartViewModel(chartOf([{ day_key: "2026-05-09", value: null }, { day_key: "2026-05-10", value: 70 }])),
    );
    expect(single.direction).toBeNull();
  });

  it("chronological endpoints ignore the RTL draw order", () => {
    const points = [
      { day_key: "2026-05-09", value: 70 },
      { day_key: "2026-05-10", value: null },
      { day_key: "2026-05-11", value: 74 },
    ];
    const ltr = buildChartInsight(buildChartViewModel(chartOf(points), { direction: "ltr" }));
    const rtl = buildChartInsight(buildChartViewModel(chartOf(points), { direction: "rtl" }));
    expect(ltr.direction).toBe("up");
    expect(rtl.direction).toBe("up");
    expect(rtl.seriesEndpoints[0]).toEqual(ltr.seriesEndpoints[0]);
  });

  it("gaps between the endpoints do not fabricate a trend change", () => {
    const insight = buildChartInsight(
      buildChartViewModel(
        chartOf([
          { day_key: "2026-05-09", value: 70 },
          { day_key: "2026-05-10", value: null },
          { day_key: "2026-05-11", value: 71 },
        ]),
      ),
    );
    expect(insight.direction).toBe("up");
    expect(insight.seriesEndpoints[0]).toEqual({
      id: "weight",
      label: "وزن",
      first: 70,
      last: 71,
    });
  });
});

describe("PD-13 — the shared summary (screen reader = what is drawn)", () => {
  it("speaks the metric, the period, the data days and the missingness", () => {
    const model = buildChartViewModel(
      chartOf([
        { day_key: "2026-05-09", value: 70 },
        { day_key: "2026-05-10", value: null },
        { day_key: "2026-05-11", value: 71 },
      ]),
    );
    const insight = buildChartInsight(model);
    const summary = chartAccessibilitySummary(model, insight, {
      title: "وزن",
      periodLabel: "۳۰ روز اخیر",
    });
    expect(summary).toContain("وزن");
    expect(summary).toContain("۳۰ روز اخیر");
    expect(summary).toContain("۲ روز دارای داده");
    expect(summary).toContain("۱ روز بدون داده");
    expect(summary).toContain("روند صعودی از ۷۰ به ۷۱");
    // Never a cause the contract does not define.
    expect(summary).not.toContain("ثبت نشده");
    expect(summary).not.toContain("دستگاه");
  });

  it("an empty window is said plainly, with no direction invented", () => {
    const model = buildChartViewModel(chartOf([{ day_key: "2026-05-09", value: null }]));
    const insight = buildChartInsight(model);
    const summary = chartAccessibilitySummary(model, insight, { title: "وزن" });
    expect(summary).toContain("بدون داده در این بازه");
    expect(summary).not.toContain("روند");
  });
});
