/**
 * P5-35 — Visual regression matrix (deterministic DOM baselines).
 *
 * WHY: the design system is mature (P0–P4 frozen contracts). Silent drift in
 * structure, spacing, typography wiring, states or theming must be DETECTABLE.
 * This suite renders a canonical matrix of components × themes × states and
 * compares the serialized host tree against reviewed JSON baselines in
 * `visual/baselines/` — exact-match at the DOM level.
 *
 * What this layer is NOT: a pixel screenshot service. PNG capture needs an
 * emulator/device harness that this environment does not have — that layer is
 * specified in visual/README.md and reported NOT RUN (P5 §36 honesty rule).
 * The DOM layer catches the majority of real regressions (structure, order,
 * style values, a11y labels, state wiring) deterministically, with zero
 * flake: no network, no clock, no randomness — fixtures carry fixed dates.
 *
 * Workflow:
 *   jest visual/matrix            → compare (CI gate)
 *   npm run visual:approve        → regenerate baselines AFTER REVIEWING the diff
 */

import React from "react";
import { act, render } from "@testing-library/react-native";
import fs from "fs";
import path from "path";

import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import type { AppTheme } from "@/src/theme/types";

import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Card } from "@/src/components/ui/Card";
import { Input } from "@/src/components/ui/Input";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { SuccessState } from "@/src/components/feedback/SuccessState";
import { OfflineBanner } from "@/src/components/feedback/OfflineBanner";
import { ProgressChartCard } from "@/src/features/progress/components/charts/ProgressChartCard";
import { BP_CHART } from "@/src/features/progress/testing/progressFixtures";
import type { ProgressChart } from "@/src/lib/api/endpoints/progress";

let mockTheme: AppTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

const BASELINE_DIR = path.join(__dirname, "baselines");
const UPDATE = process.env.VISUAL_UPDATE === "1";

/** A minimal drawable line chart with a deliberate data gap (fixed dates). */
function lineChart(): ProgressChart {
  return {
    ...BP_CHART,
    id: "visual-bp",
    title: "فشار خون",
    type: "line",
    summary: { label: "آخرین", value: 128, unit: "mmhg" },
    series: [
      {
        id: "systolic",
        label: "سیستولیک",
        color_key: "primary",
        points: [
          { day_key: "2026-05-09", value: 132 },
          { day_key: "2026-05-10", value: null },
          { day_key: "2026-05-11", value: 128 },
        ],
      },
    ],
    empty: false,
  };
}

/** A chart the backend says cannot be drawn → summary-only block. */
function summaryChart(): ProgressChart {
  return {
    ...lineChart(),
    id: "visual-summary",
    series: [],
    empty: false,
  };
}

type Case = {
  name: string;
  theme: AppTheme;
  element: React.ReactElement;
  /** Fire the device layout event so layout-dependent plots render. */
  fireLayout?: boolean;
};

const CASES: Case[] = [
  { name: "appText-hierarchy-light", theme: lightTheme, element: (
    <>
      <AppText variant="headingLg">فشار خون امروز</AppText>
      <AppText variant="bodyMd">آخرین اندازه‌گیری ۱۲۸ روی ۸۲ بود.</AppText>
      <AppText variant="captionSm" color="tertiary">۷ روز اخیر</AppText>
    </>
  ) },
  { name: "button-primary-light", theme: lightTheme, element: (
    <Button title="ذخیره" onPress={() => undefined} />
  ) },
  { name: "button-primary-disabled-light", theme: lightTheme, element: (
    <Button title="ذخیره" onPress={() => undefined} disabled />
  ) },
  { name: "button-outline-dark", theme: darkTheme, element: (
    <Button title="انصراف" variant="outline" onPress={() => undefined} />
  ) },
  { name: "input-error-light", theme: lightTheme, element: (
    <Input label="کد ملی" error="کد ملی را کامل وارد کنید" />
  ) },
  { name: "card-light", theme: lightTheme, element: (
    <Card>
      <AppText variant="bodyMd">محتوای کارت</AppText>
    </Card>
  ) },
  { name: "empty-state-light", theme: lightTheme, element: (
    <EmptyState title="هنوز چیزی ثبت نشده" message="با ثبت اولین اندازه‌گیری شروع کنید." />
  ) },
  { name: "empty-state-dark", theme: darkTheme, element: (
    <EmptyState title="هنوز چیزی ثبت نشده" message="با ثبت اولین اندازه‌گیری شروع کنید." />
  ) },
  { name: "success-state-light", theme: lightTheme, element: (
    <SuccessState title="ذخیره شد" message="اندازه‌گیری شما ثبت شد." />
  ) },
  { name: "success-state-dark", theme: darkTheme, element: (
    <SuccessState title="ذخیره شد" message="اندازه‌گیری شما ثبت شد." />
  ) },
  { name: "offline-banner-light", theme: lightTheme, element: <OfflineBanner visible /> },
  { name: "chart-line-populated-light", theme: lightTheme, element: (
    <ProgressChartCard
      chart={lineChart()}
      range="last_7_days"
      direction="rtl"
      onRequestHide={() => {}}
      onRequestRangeChange={() => {}}
      openMenu={false}
      onMenuOpened={() => {}}
      onMenuClosed={() => {}}
    />
  ), fireLayout: true },
  { name: "chart-line-populated-dark", theme: darkTheme, element: (
    <ProgressChartCard
      chart={lineChart()}
      range="last_7_days"
      direction="rtl"
      onRequestHide={() => {}}
      onRequestRangeChange={() => {}}
      openMenu={false}
      onMenuOpened={() => {}}
      onMenuClosed={() => {}}
    />
  ), fireLayout: true },
  { name: "chart-summary-only-dark", theme: darkTheme, element: (
    <ProgressChartCard
      chart={summaryChart()}
      range="last_7_days"
      direction="rtl"
      onRequestHide={() => {}}
      onRequestRangeChange={() => {}}
      openMenu={false}
      onMenuOpened={() => {}}
      onMenuClosed={() => {}}
    />
  ) },
  { name: "chart-failed-light", theme: lightTheme, element: (
    <ProgressChartCard
      chart={lineChart()}
      range="last_7_days"
      direction="rtl"
      failed
      onRetry={() => {}}
      onRequestHide={() => {}}
      onRequestRangeChange={() => {}}
      openMenu={false}
      onMenuOpened={() => {}}
      onMenuClosed={() => {}}
    />
  ), fireLayout: true },
];

function serialize(element: React.ReactElement, fireLayout?: boolean): string {
  const utils = render(element);
  if (fireLayout) {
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
  }
  return JSON.stringify(utils.toJSON(), null, 2);
}

describe("visual regression matrix (P5-35)", () => {
  beforeAll(() => {
    fs.mkdirSync(BASELINE_DIR, { recursive: true });
  });

  it.each(CASES)("$name matches the reviewed baseline", ({ name, theme, element, fireLayout }) => {
    mockTheme = theme;
    const actual = serialize(element, fireLayout);
    const file = path.join(BASELINE_DIR, `${name}.json`);

    if (UPDATE) {
      fs.writeFileSync(file, actual, "utf8");
      return;
    }

    expect(fs.existsSync(file)).toBe(true);
    const baseline = fs.readFileSync(file, "utf8");
    // Exact match at the DOM level: any structural, style-value, ordering or
    // a11y-label drift fails here. Review the diff, then visual:approve.
    expect(actual).toBe(baseline);
  });
});
