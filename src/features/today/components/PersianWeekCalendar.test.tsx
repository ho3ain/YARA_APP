/**
 * PersianWeekCalendar — the gesture-only week strip.
 *
 * Locks the redesign's contract: the two arrow buttons are gone, the strip
 * itself pages the week (and keeps an accessible path for screen readers via
 * accessibility actions), a day is still selectable, and «رفتن به امروز»
 * appears only when the reader has walked away from today.
 */
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react-native";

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

describe("PersianWeekCalendar", () => {
  it("no longer offers arrow buttons for changing the week", () => {
    renderStrip();
    expect(screen.queryByLabelText("هفته قبل")).toBeNull();
    expect(screen.queryByLabelText("هفته بعد")).toBeNull();
  });

  it("shows the Jalali month of the selected day", () => {
    renderStrip();
    // 2026-01-10 → ۲۰ دی ۱۴۰۴
    expect(screen.getByText("دی ۱۴۰۴")).toBeTruthy();
  });

  it("keeps the month caption outside the sliding strip", () => {
    renderStrip();
    // The caption must not live inside the pager: dragging the strip would
    // otherwise carry the date the user is reading along with it.
    const strip = screen.getByTestId("today-week-strip");
    expect(within(strip).queryByText("دی ۱۴۰۴")).toBeNull();
    expect(screen.getByText("دی ۱۴۰۴")).toBeTruthy();
  });

  it("lays the days out left to right (Saturday leftmost)", () => {
    renderStrip();
    const rows = screen.getAllByTestId("today-week-days", { includeHiddenElements: true });
    const flat = JSON.stringify(rows[0].props.style ?? {});
    // Explicit LTR override: the device's global RTL flag must not mirror it.
    expect(flat).toContain('"direction":"ltr"');
    expect(flat).toContain('"flexDirection":"row"');
  });

  it("renders the neighbouring weeks once the strip is laid out, so a drag reveals them", () => {
    renderStrip();
    fireEvent(screen.getByTestId("today-week-strip"), "layout", {
      nativeEvent: { layout: { width: 320, height: 72 } },
    });
    expect(
      screen.getAllByTestId("today-week-days", { includeHiddenElements: true }),
    ).toHaveLength(3);
    // Three weeks now exist: previous (۳…۹), current (۱۰…۱۶), next (۱۷…۲۳).
    expect(screen.getByText("۳")).toBeTruthy();
    expect(screen.getByText("۱۷")).toBeTruthy();
  });

  it("still selects a day by tapping it", () => {
    const { onSelectDate } = renderStrip();
    // The strip runs دی ۲۰…۲۶; ۲۱ is the Gregorian 11th.
    fireEvent.press(screen.getByText("۲۱"));
    expect(onSelectDate).toHaveBeenCalledTimes(1);
    const picked = onSelectDate.mock.calls[0][0] as Date;
    expect(picked.getDate()).toBe(11);
  });

  it("pages forward and back through accessibility actions (no arrows needed)", () => {
    const { onSelectDate } = renderStrip();

    fireEvent(screen.getByTestId("today-week-strip"), "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    const next = onSelectDate.mock.calls[0][0] as Date;
    expect(next.getDate()).toBe(17); // a week after the selected Saturday

    fireEvent(screen.getByTestId("today-week-strip"), "accessibilityAction", {
      nativeEvent: { actionName: "decrement" },
    });
    const prev = onSelectDate.mock.calls[1][0] as Date;
    expect(prev.getDate()).toBe(3);
  });

  it("puts «رفتن به امروز» BELOW the strip, never above it", () => {
    renderStrip();

    // Document order across the whole rendered strip: the swipeable week
    // comes first, the «رفتن به امروز» shortcut follows it (so it sits below).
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
