import React from "react";
import { StyleSheet } from "react-native";
import { render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import type { ProgressDayGroup } from "@/src/lib/api/endpoints/progress";
import { ProgressListView } from "./ProgressListView";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

jest.mock("@react-navigation/native", () => ({
  useScrollToTop: () => {},
}));

function flatten(style: unknown): Record<string, unknown> {
  const resolved =
    typeof style === "function"
      ? (style as (state: { pressed: boolean }) => unknown)({ pressed: false })
      : style;
  return StyleSheet.flatten(resolved as never) as Record<string, unknown>;
}

const days: ProgressDayGroup[] = [
  {
    day_key: "2026-05-10",
    event_count: 3,
    events: [
      {
        id: "ev-1",
        tab: "medications",
        kind: "medication_dose",
        title: "متفورمین",
        at: "2026-05-10T05:37:00.000Z",
        day_key: "2026-05-10",
        time: "09:07",
        recorded_time: "09:07",
        primary_value: "۲ قرص",
        status: { code: "taken", label: "مصرف شد", tone: "positive" },
        fields: [],
        note: "بعد از غذا",
      } as ProgressDayGroup["events"][number],
    ],
  },
];

describe("ProgressListView (FEAT-002 R-04)", () => {
  it("is fully RTL: list direction and Persian text right-aligned", () => {
    render(<ProgressListView days={days} totalEvents={3} />);

    const list = screen.getByTestId("progress-list");
    expect(flatten(list.props.contentContainerStyle).direction).toBe("rtl");

    // Day header (Persian date) pinned right.
    const heading = screen.getByText(/یکشنبه/);
    expect(flatten(heading.props.style).textAlign).toBe("right");

    // Event title right-aligned.
    expect(flatten(screen.getByText("متفورمین").props.style).textAlign).toBe(
      "right",
    );

    // Clipped-days note: right-aligned Persian text.
    const clipped = screen.getByText(/۲ مورد دیگر/);
    expect(flatten(clipped.props.style).textAlign).toBe("right");

    // Note text right-aligned.
    const note = screen.getByText(/یادداشت: بعد از غذا/);
    expect(flatten(note.props.style).textAlign).toBe("right");
  });
});
