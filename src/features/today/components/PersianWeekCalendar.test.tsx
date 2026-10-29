/**
 * PersianWeekCalendar — the day picker.
 *
 * Locks the contract: the selected date is printed in full above the strip, the
 * strip is a native paged list (three weeks — previous, current, next) that
 * commits a page change on swipe, the two arrows page the same way, a day is
 * still selectable by tap, and «رفتن به امروز» sits BELOW the strip.
 */
import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { PersianWeekCalendar } from "./PersianWeekCalendar";

// The theme provider reads persisted settings through AsyncStorage on mount;
// the strip only needs the token values.
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

// 2026-01-10 is a Saturday: the first column of a Persian week.
const SELECTED = new Date(2026, 0, 10, 10, 0, 0);

function renderStrip(overrides: Partial<React.ComponentProps<typeof PersianWeekCalendar>> = {}) {
  const onSelectDate = jest.fn();
  const onGoToToday = jest.fn();
  render(
    <PersianWeekCalendar
      selectedDate={SELECTED}
      onSelectDate={onSelectDate}
      onGoToToday={onGoToToday}
      {...overrides}
    />,
  );
  return { onSelectDate, onGoToToday };
}

/** Give the pager a real width, the way a device layout pass would. */
function layOutStrip(width = 320) {
  act(() => {
    fireEvent(screen.getByTestId("today-week-pager"), "layout", {
      nativeEvent: { layout: { width, height: 72 } },
    });
  });
}

describe("PersianWeekCalendar", () => {
  it("prints the SELECTED day in full, above the strip", () => {
    renderStrip();
    // 2026-01-10 → ۲۰ دی ۱۴۰۴
    const label = screen.getByTestId("today-date-label");
    expect(within(label).getByText("۲۰ دی ۱۴۰۴")).toBeTruthy();
  });

  it("keeps that date label outside the sliding strip", () => {
    renderStrip();
    const strip = screen.getByTestId("today-week-strip");
    expect(within(strip).queryByTestId("today-date-label")).toBeNull();
    expect(screen.getByTestId("today-date-label")).toBeTruthy();
  });

  it("follows the selection: picking a day rewrites the caption", () => {
    const { rerender } = render(
      <PersianWeekCalendar
        selectedDate={SELECTED}
        onSelectDate={jest.fn()}
        onGoToToday={jest.fn()}
      />,
    );
    expect(within(screen.getByTestId("today-date-label")).getByText("۲۰ دی ۱۴۰۴")).toBeTruthy();

    rerender(
      <PersianWeekCalendar
        selectedDate={new Date(2026, 0, 14, 9, 0, 0)}
        onSelectDate={jest.fn()}
        onGoToToday={jest.fn()}
      />,
    );
    expect(within(screen.getByTestId("today-date-label")).getByText("۲۴ دی ۱۴۰۴")).toBeTruthy();
  });

  it("offers both arrows, and they page the week in the right direction", () => {
    const { onSelectDate } = renderStrip();

    fireEvent.press(screen.getByTestId("today-week-next"));
    const next = onSelectDate.mock.calls[0][0] as Date;
    expect(next.getDate()).toBe(17); // a week after the selected Saturday

    fireEvent.press(screen.getByTestId("today-week-prev"));
    const prev = onSelectDate.mock.calls[1][0] as Date;
    expect(prev.getDate()).toBe(3);
  });

  it("commits a page change when the strip is swiped (native paging)", () => {
    const { onSelectDate } = renderStrip();
    layOutStrip(320);

    // A swipe that lands on the next page — exactly what pagingEnabled reports.
    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 640, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    const next = onSelectDate.mock.calls[0][0] as Date;
    expect(next.getDate()).toBe(17);

    // The other direction.
    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 0, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    const prev = onSelectDate.mock.calls[1][0] as Date;
    expect(prev.getDate()).toBe(3);
  });

  it("ignores a swipe that settles back on the current page", () => {
    const { onSelectDate } = renderStrip();
    layOutStrip(320);

    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 320, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    expect(onSelectDate).not.toHaveBeenCalled();
  });

  it("pages over three weeks — previous, current, next", () => {
    renderStrip();
    layOutStrip(320);

    // The list really holds three pages (rendering is virtualized, so the
    // assertion is about the data the pager can travel to, not the mount count).
    const list = screen.getByTestId("today-week-strip");
    const weeks = (list.props.data ?? []) as Date[];
    expect(weeks).toHaveLength(3);
    expect(weeks[1].getDate()).toBe(10); // the selected Saturday
    expect(weeks[0].getDate()).toBe(3); // one week before
    expect(weeks[2].getDate()).toBe(17); // one week after
  });

  it("lays the days out left to right (Saturday leftmost)", () => {
    renderStrip();
    const rows = screen.getAllByTestId("today-week-days", { includeHiddenElements: true });
    const flat = JSON.stringify(rows[0].props.style ?? {});
    expect(flat).toContain('"flexDirection":"row"');
  });

  it("still selects a day by tapping it", () => {
    const { onSelectDate } = renderStrip();
    // The strip runs دی ۲۰…۲۶; ۲۱ is the Gregorian 11th.
    fireEvent.press(screen.getByText("۲۱"));
    expect(onSelectDate).toHaveBeenCalledTimes(1);
    const picked = onSelectDate.mock.calls[0][0] as Date;
    expect(picked.getDate()).toBe(11);
  });

  it("keeps previous/next for screen readers through accessibility actions", () => {
    const { onSelectDate } = renderStrip();

    fireEvent(screen.getByTestId("today-week-strip"), "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    expect((onSelectDate.mock.calls[0][0] as Date).getDate()).toBe(17);

    fireEvent(screen.getByTestId("today-week-strip"), "accessibilityAction", {
      nativeEvent: { actionName: "decrement" },
    });
    expect((onSelectDate.mock.calls[1][0] as Date).getDate()).toBe(3);
  });

  it("puts «رفتن به امروز» BELOW the strip, never above it", () => {
    renderStrip();

    const order: string[] = [];
    const walk = (node: unknown): void => {
      if (!node || typeof node !== "object") return;
      const el = node as { props?: { testID?: string }; children?: unknown[] };
      if (el.props?.testID) order.push(el.props.testID);
      for (const child of el.children ?? []) walk(child);
    };
    walk((screen as unknown as { toJSON: () => unknown }).toJSON());

    const stripIndex = order.indexOf("today-week-strip");
    const returnIndex = order.indexOf("today-week-return");
    expect(stripIndex).toBeGreaterThanOrEqual(0);
    expect(returnIndex).toBeGreaterThan(stripIndex);
  });

  it("offers a way back to today only when today is not selected", () => {
    const { onGoToToday } = renderStrip();
    fireEvent.press(screen.getByLabelText("رفتن به امروز"));
    expect(onGoToToday).toHaveBeenCalled();

    screen.unmount();
    render(
      <PersianWeekCalendar
        selectedDate={new Date()}
        onSelectDate={jest.fn()}
        onGoToToday={jest.fn()}
      />,
    );
    expect(screen.queryByLabelText("رفتن به امروز")).toBeNull();
  });
});
