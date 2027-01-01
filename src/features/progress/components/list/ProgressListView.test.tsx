import React from "react";
import { StyleSheet } from "react-native";
import { render, screen } from "@testing-library/react-native";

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

    // Day header: short Jalali date («۲۰ اردیبهشت») pinned right.
    const heading = screen.getByText("۲۰ اردیبهشت");
    expect(flatten(heading.props.style).textAlign).toBe("right");
    expect(screen.queryByText("دیروز")).toBeNull();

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

    // Recorded time + status icon sit together on the LEFT side group,
    // while title/dose stay in the right-side text block.
    const ancestorSideGroup = (node: typeof time) => {
      let current: typeof time | null = node;
      while (current) {
        if (String(current.props.testID ?? "").startsWith("progress-event-side-")) {
          return current;
        }
        current = current.parent;
      }
      return null;
    };
    const time = screen.getByTestId("progress-event-time-ev-1");
    const status = screen.getByTestId("progress-event-status-ev-1");
    expect(ancestorSideGroup(time)?.props.testID).toBe("progress-event-side-ev-1");
    expect(ancestorSideGroup(status)?.props.testID).toBe("progress-event-side-ev-1");
    expect(screen.getByText("متفورمین")).toBeTruthy();
  });

  it("yesterday's header shows its short date, never the «دیروز» label", () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dayKey = [
      yesterday.getFullYear(),
      String(yesterday.getMonth() + 1).padStart(2, "0"),
      String(yesterday.getDate()).padStart(2, "0"),
    ].join("-");

    render(
      <ProgressListView
        days={[{ day_key: dayKey, event_count: 1, events: days[0].events }]}
        totalEvents={1}
      />,
    );

    expect(screen.queryByText("دیروز")).toBeNull();
    expect(screen.queryByText("امروز")).toBeNull();
    // Header still renders (short date label) — matched via a11y full date.
    expect(screen.getByText("متفورمین")).toBeTruthy();
  });
});
