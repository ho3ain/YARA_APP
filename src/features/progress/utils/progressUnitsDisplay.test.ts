import {
  buildChartViewModel,
  chartSummaryDisplay,
} from "./progressChartModel";

import type { MeasurementUnits } from "@/src/lib/settings/measurementUnits";

// The read-model type is taken from the function under test, so this file does
// not duplicate the API surface it has to satisfy.
type ProgressChart = Parameters<typeof buildChartViewModel>[0];

const METRIC: MeasurementUnits = { weight_unit: "kg", height_unit: "cm" };
const IMPERIAL: MeasurementUnits = { weight_unit: "lb", height_unit: "ft_in" };

function weightChart(): ProgressChart {
  return {
    id: "weight",
    title: "وزن",
    type: "line",
    axis: { unit: "kg", min: 70, max: 80, reference: { label: "هدف", min: 72, max: 74 } },
    summary: { value: 72.5, unit: "kg", label: "میانگین", tone: "neutral" },
    series: [
      {
        id: "s1",
        label: "وزن",
        points: [
          { day_key: "2026-09-01", value: 73 },
          { day_key: "2026-09-02", value: 72 },
        ],
      },
    ],
  } as unknown as ProgressChart;
}

describe("measurement units in the progress chart", () => {
  it("draws and labels the chart in the unit the account chose", () => {
    const metric = buildChartViewModel(weightChart(), { display: METRIC });
    const imperial = buildChartViewModel(weightChart(), { display: IMPERIAL });

    expect(metric.unit).toBe("کیلوگرم");
    expect(metric.series[0].values).toEqual([73, 72]);
    expect(imperial.unit).toBe("پوند");
    expect(imperial.series[0]!.values.map((v) => Number((v as number).toFixed(1)))).toEqual([
      160.9, 158.7,
    ]);
    // the domain moves with the numbers, or the line would be drawn against a
    // kilogram axis while printing pounds
    expect(Number(imperial.yMax.toFixed(1))).toBe(160.9);
    expect(imperial.reference?.min).toBeCloseTo(158.7, 1);
  });

  it("summarises in the same unit as the drawing", () => {
    expect(chartSummaryDisplay(weightChart(), IMPERIAL)).toEqual({
      value: expect.closeTo(159.8, 1),
      unit: "پوند",
    });
    expect(chartSummaryDisplay(weightChart(), METRIC).unit).toBe("کیلوگرم");
  });

  it("leaves a chart of another measurement exactly as stored", () => {
    const pressure = {
      ...weightChart(),
      axis: { unit: "mmHg" },
      summary: { value: 120, unit: "mmHg", label: "سیستولیک", tone: "neutral" },
    } as unknown as ProgressChart;

    expect(buildChartViewModel(pressure, { display: IMPERIAL }).unit).toBe("mmHg");
    expect(chartSummaryDisplay(pressure, IMPERIAL)).toEqual({
      value: 120,
      unit: "mmHg",
    });
  });
});
