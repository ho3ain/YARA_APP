import {
  buildActivityCards,
  buildMeasurementCards,
  buildRealTrend,
} from "./performanceCards";
import type { ProgressDayGroup, ProgressEvent } from "@/src/lib/api/endpoints/progress";

function measurementEvent(
  id: string,
  dayKey: string,
  time: string,
  value: string,
): ProgressEvent {
  return {
    id,
    tab: "measurements",
    kind: "measurement_weight",
    title: "وزن بدن",
    at: `${dayKey}T12:00:00.000Z`,
    day_key: dayKey,
    time,
    fields: [{ key: "value", label: "kg", value }],
  };
}

describe("performance cards", () => {
  it("shows the latest real reading and derives a real trend from numeric values", () => {
    const days: ProgressDayGroup[] = [
      {
        day_key: "2026-05-09",
        event_count: 1,
        events: [measurementEvent("m1", "2026-05-09", "08:00", "70")],
      },
      {
        day_key: "2026-05-10",
        event_count: 1,
        events: [measurementEvent("m2", "2026-05-10", "08:00", "71.4")],
      },
    ];

    const cards = buildMeasurementCards(days);
    expect(cards).toHaveLength(1);
    expect(cards[0].id).toBe("m2");
    expect(cards[0].values).toEqual([{ label: "71.4 kg" }]);
    expect(cards[0].trendPoints).toEqual([
      { x: 0, y: 46 },
      { x: 100, y: 10 },
    ]);
  });

  it("never fabricates a trend line from a single reading", () => {
    const days: ProgressDayGroup[] = [
      {
        day_key: "2026-05-10",
        event_count: 1,
        events: [measurementEvent("m2", "2026-05-10", "08:00", "71.4")],
      },
    ];
    expect(buildMeasurementCards(days)[0].trendPoints).toBeUndefined();
    expect(
      buildRealTrend([
        {
          dayKey: "2026-05-10",
          time: "08:00",
          event: measurementEvent("m2", "2026-05-10", "08:00", "71.4"),
        },
      ]),
    ).toBeUndefined();
  });

  it("builds activity cards from real fields with no fabricated bar-chart config", () => {
    const days: ProgressDayGroup[] = [
      {
        day_key: "2026-05-10",
        event_count: 1,
        events: [
          {
            id: "act-1",
            tab: "activities",
            kind: "activity_log",
            title: "پیاده‌روی",
            at: "2026-05-10T08:00:00.000Z",
            day_key: "2026-05-10",
            time: "11:30",
            fields: [{ key: "amount", label: "مدت", value: "۲۵ دقیقه" }],
          },
        ],
      },
    ];

    const cards = buildActivityCards(days);
    expect(cards).toHaveLength(1);
    expect(cards[0].mainValue).toBe("۲۵ دقیقه");
    expect(cards[0].subCaption).toContain("۱۱:۳۰");
    expect(cards[0].chartType).toBeUndefined();
  });
});
