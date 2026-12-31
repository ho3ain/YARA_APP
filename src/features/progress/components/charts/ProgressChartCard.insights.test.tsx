/**
 * ProgressChartCard — the two TS-PROG deliverables at the card level:
 *
 * TS-PROG-A11Y-001: the plot exposes a Persian summary built from the SAME
 * insight the visual layer uses — metric + window + data days + missingness +
 * the values' direction (when a single series can support one).
 *
 * TS-PROG-TRUTH-001: missing days get one restrained «N روز بدون داده» note;
 * a real zero never triggers it; a chart with no gaps shows no note. The note
 * names no cause (the contract does not define one).
 *
 * The card is rendered for real (only theme/storage mocked); the fixtures are
 * the same read-model shapes the dashboard tests use.
 */
import React from "react";
import { act, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import {
  BP_CHART,
  DAILY_STATUS_CHART,
} from "../../testing/progressFixtures";
import type { ProgressChart } from "@/src/lib/api/endpoints/progress";
import { ProgressChartCard } from "./ProgressChartCard";

const mockMenu = { open: false, openFn: jest.fn(), closeFn: jest.fn() };

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));


function weightChartWithGap(): ProgressChart {
  return {
    id: "weight",
    section_id: "weight",
    title: "وزن",
    type: "line",
    summary: { label: "میانگین", value: 70, unit: "kg" },
    axis: { unit: "kg", min: 50, max: 100 },
    series: [
      {
        id: "weight",
        label: "وزن",
        color_key: "primary",
        points: [
          { day_key: "2026-05-09", value: 70 },
          { day_key: "2026-05-10", value: null },
          { day_key: "2026-05-11", value: 71.4 },
        ],
      },
    ],
    empty: false,
  };
}

function renderCard(chart: ProgressChart) {
  const utils = render(
    <ProgressChartCard
      chart={chart}
      range="last_7_days"
      direction="rtl"
      onRequestHide={() => {}}
      onRequestRangeChange={() => {}}
      openMenu={mockMenu.open}
      onMenuOpened={mockMenu.openFn}
      onMenuClosed={mockMenu.closeFn}
    />,
  );
  // The plot renders after a real width measurement; jest never fires
  // onLayout on its own, so the device event is simulated here.
  act(() => {
    utils.root
      .findAll((node) => typeof node.props.onLayout === "function")
      .forEach((node) => {
        const onLayout = node.props.onLayout as
          | ((event: unknown) => void)
          | undefined;
        onLayout?.({ nativeEvent: { layout: { width: 320 } } });
      });
  });
  return utils;
}

describe("ProgressChartCard — TS-PROG-A11Y-001 (chart summaries)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("the plot announces metric, window, data days and the values' direction", async () => {
    renderCard(weightChartWithGap());
    const plots = await screen.findAllByLabelText(
      /وزن؛ .*؛ ۲ روز دارای داده؛ ۱ روز بدون داده؛ روند صعودی از ۷۰ به ۷۱\.۴۰\./,
    );
    expect(plots.length).toBeGreaterThanOrEqual(1);
  });

  it("a multi-series chart describes counts and gaps without inventing one direction", async () => {
    renderCard(DAILY_STATUS_CHART);
    const plot = (await screen.findAllByLabelText(/وضعیت روزانهٔ داروها؛/))[0];
    expect(plot.props.accessibilityLabel).toContain("۳ روز دارای داده");
    // Two series → no single "trend" is fabricated for the whole card.
    expect(plot.props.accessibilityLabel).not.toContain("روند");
    // The day with a real zero is data — no missing-days claim.
    expect(plot.props.accessibilityLabel).not.toContain("بدون داده");
  });

  it("the blood-pressure chart's summary names the window it really covers", async () => {
    renderCard(BP_CHART);
    const plot = (await screen.findAllByLabelText(/فشار خون؛/))[0];
    expect(plot.props.accessibilityLabel).toContain("۱۹/۲/۱۴۰۵");
    expect(plot.props.accessibilityLabel).toContain("۲۰/۲/۱۴۰۵");
  });
});

describe("ProgressChartCard — TS-PROG-TRUTH-001 (missing ≠ zero, quietly)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("a chart with a gap shows the restrained note once — no cause claimed", async () => {
    renderCard(weightChartWithGap());
    const note = await screen.findByText("۱ روز بدون داده");
    expect(note).toBeTruthy();
    expect(screen.queryByText(/ثبت نشده|دستگاه|قطع/)).toBeNull();
    // The note appears exactly once — no warning wall.
    expect(screen.getAllByText("۱ روز بدون داده")).toHaveLength(1);
  });

  it("a chart with no gaps shows no note at all", async () => {
    renderCard(BP_CHART);
    await screen.findByLabelText(/فشار خون؛/);
    expect(screen.queryByText(/روز بدون داده/)).toBeNull();
  });

  it("a real zero never counts as a missing day", async () => {
    renderCard(DAILY_STATUS_CHART);
    await screen.findByLabelText(/وضعیت روزانهٔ داروها؛/);
    expect(screen.queryByText(/روز بدون داده/)).toBeNull();
  });
});
