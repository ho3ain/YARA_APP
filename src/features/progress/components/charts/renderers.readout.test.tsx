/**
 * §42/A — the chart touch readout + the non-color dash channel.
 *
 * Tap the plot → the nearest day pins: a guide line on the SVG and a TEXT
 * readout naming every series' value (so values never depend on colors).
 * A second tap on the same column releases the pin.
 */
import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { LineRenderer } from "./renderers";
import { seriesDashPattern } from "../../utils/progressPalette";
import {
  buildChartViewModel,
  type ChartViewModel,
} from "../../utils/progressChartModel";
import { BP_CHART } from "../../testing/progressFixtures";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

/** Real view model from the BP fixture; `n` = how many series to draw. */
const model = (seriesCount: number): ChartViewModel => {
  const base = BP_CHART.series ?? [];
  const fallbackSeries = base[0];
  if (!fallbackSeries) {
    throw new Error("BP_CHART fixture must define at least one series");
  }
  const series = Array.from({ length: seriesCount }, (_, i) =>
    i < base.length
      ? base[i]!
      : {
          ...fallbackSeries,
          id: `extra-${i}`,
          label: `سری ${i + 1}`,
        },
  );
  return buildChartViewModel({ ...BP_CHART, series });
};

describe("chart touch readout (§42/A)", () => {
  it("pins the nearest day and names every series' value in text", () => {
    const { getByLabelText, getByText, queryByText } = render(
      <LineRenderer model={model(2)} chart={{} as never} width={300} direction="ltr" />,
    );
    expect(queryByText("سری 1")).toBeNull();
    fireEvent.press(getByLabelText(/نمودار/), {
      nativeEvent: { locationX: 200 },
    });
    expect(getByText(/سیستولیک/)).toBeTruthy();
    expect(getByText(/دیاستولیک/)).toBeTruthy();
  });

  it("releases the pin when the same column is tapped again", () => {
    const { getByLabelText, getByText, queryByText } = render(
      <LineRenderer model={model(1)} chart={{} as never} width={300} direction="ltr" />,
    );
    const chart = getByLabelText(/نمودار/);
    fireEvent.press(chart, { nativeEvent: { locationX: 40 } });
    expect(getByText(/سیستولیک/)).toBeTruthy();
    fireEvent.press(chart, { nativeEvent: { locationX: 40 } });
    expect(queryByText(/سیستولیک/)).toBeNull();
  });

  it("keeps a non-color dash channel for late series (WCAG 1.4.1)", () => {
    expect(seriesDashPattern(0)).toBeUndefined();
    expect(seriesDashPattern(2)).toBeUndefined();
    expect(seriesDashPattern(3)).toBe("6 3");
    expect(seriesDashPattern(4)).toBe("2 3");
    expect(seriesDashPattern(5)).toBe("6 3 2 3");
    expect(seriesDashPattern(6)).toBeUndefined();
  });

  it("draws the dash rhythm on the SVG paths of late series", () => {
    const { toJSON } = render(
      <LineRenderer model={model(5)} chart={{} as never} width={300} direction="ltr" />,
    );
    const html = JSON.stringify(toJSON());
    // SVG serializes dash arrays element-wise: series index 4 → ["2","3"].
    expect(html).toContain('"2","3"');
  });
});
