/**
 * Real-library integration smoke test.
 *
 * Unlike `CalendarPickerModal.test.tsx` (which captures the wrapper's side
 * of the boundary), nothing is mocked here except the theme: the actual
 * `react-native-ui-datepicker` renders, so this pins that the installed
 * version resolves/transforms in the app's Jest/Metro setup and — with the
 * wrapper's explicit `calendar="jalali"` — really shows a Jalali month with
 * Persian digits and returns the tapped Jalali day.
 */
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { CalendarPickerModal } from "./CalendarPickerModal";

const mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

it("renders the real library as a Jalali calendar and confirms the tapped day", () => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();

  render(
    <CalendarPickerModal
      visible
      value={{ year: 1405, month: 8, day: 3, calendarType: "jalali" }}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />,
  );

  // Jalali month/year header (آبان ۱۴۰۵), not a Gregorian October 2026.
  expect(screen.getByLabelText("انتخاب ماه — ماه فعلی آبان")).toBeTruthy();
  expect(screen.getByLabelText("انتخاب سال — سال فعلی ۱۴۰۵")).toBeTruthy();
  expect(screen.queryByText("October")).toBeNull();

  // Saturday-first week with Persian weekday letters (شنبه تا جمعه), and the
  // selected day carrying the app-theme primary from the wrapper styles.
  const weekdayLabels = within(screen.getByTestId("weekdays"))
    .getAllByText(/./)
    .map((node) => node.props.children);
  expect(weekdayLabels).toEqual(["ش", "ی", "د", "س", "چ", "پ", "ج"]);
  expect(screen.getByLabelText("۳").props.style.backgroundColor).toBe(
    lightTheme.colors.action.primary,
  );

  // Day cells are labelled with Persian digits; tapping ۴ آبان only drafts it.
  fireEvent.press(screen.getByLabelText("۴"));
  expect(onConfirm).not.toHaveBeenCalled();

  fireEvent.press(screen.getByLabelText("تأیید تاریخ"));
  expect(onConfirm).toHaveBeenCalledWith({
    year: 1405,
    month: 8,
    day: 4,
    calendarType: "jalali",
  });
  expect(onCancel).not.toHaveBeenCalled();
});

it("navigates by month/year selectors and arrows, then confirms a day in the target month", () => {
  const onConfirm = jest.fn();

  render(
    <CalendarPickerModal
      visible
      value={{ year: 1405, month: 8, day: 3, calendarType: "jalali" }}
      onCancel={jest.fn()}
      onConfirm={onConfirm}
    />,
  );

  // Month grid: آبان → آذر.
  fireEvent.press(screen.getByLabelText("انتخاب ماه — ماه فعلی آبان"));
  expect(screen.getByTestId("month-selector")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("آذر"));
  expect(screen.getByLabelText("انتخاب ماه — ماه فعلی آذر")).toBeTruthy();

  // Header arrows move one month at a time (آذر → دی → آذر).
  fireEvent.press(screen.getByTestId("btn-next"));
  expect(screen.getByLabelText("انتخاب ماه — ماه فعلی دی")).toBeTruthy();
  fireEvent.press(screen.getByTestId("btn-prev"));
  expect(screen.getByLabelText("انتخاب ماه — ماه فعلی آذر")).toBeTruthy();

  // Year grid: ۱۴۰۵ → ۱۴۰۶ (cells are labelled with the year number).
  fireEvent.press(screen.getByLabelText("انتخاب سال — سال فعلی ۱۴۰۵"));
  expect(screen.getByTestId("year-selector")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("1406"));
  expect(screen.getByLabelText("انتخاب سال — سال فعلی ۱۴۰۶")).toBeTruthy();

  // Navigation only changes the view; the day tap chooses ۵ آذر ۱۴۰۶.
  fireEvent.press(screen.getByLabelText("۵"));
  fireEvent.press(screen.getByLabelText("تأیید تاریخ"));
  expect(onConfirm).toHaveBeenCalledWith({
    year: 1406,
    month: 9,
    day: 5,
    calendarType: "jalali",
  });
});

it("keeps the tapped day on a month boundary (library midnight-polyfill regression guard)", () => {
  const onConfirm = jest.fn();

  render(
    <CalendarPickerModal
      visible
      value={{ year: 1405, month: 8, day: 3, calendarType: "jalali" }}
      onCancel={jest.fn()}
      onConfirm={onConfirm}
    />,
  );

  // آبان has 30 days. With the library's broken midnight polyfill (see
  // `datepickerPolyfillRepair`), this tap landed on ۱ آذر in non-UTC zones
  // and flipped the visible month; both must stay on ۳۰ آبان.
  fireEvent.press(screen.getByLabelText("۳۰"));
  expect(screen.getByLabelText("انتخاب ماه — ماه فعلی آبان")).toBeTruthy();

  fireEvent.press(screen.getByLabelText("تأیید تاریخ"));
  expect(onConfirm).toHaveBeenCalledWith({
    year: 1405,
    month: 8,
    day: 30,
    calendarType: "jalali",
  });
});
