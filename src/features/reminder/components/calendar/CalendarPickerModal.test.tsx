/**
 * `CalendarPickerModal` wrapper contract.
 *
 * The third-party picker is replaced by a capture double (the same pattern
 * `CreatePatientProfileScreen.test` uses for this modal): what is under test
 * is the wrapper's side of the boundary — explicit Jalali configuration,
 * the local-noon `Date` it hands over, draft-until-confirm semantics,
 * cancel that emits nothing, per-open seeding, and today/invalid handling.
 * Conversion correctness itself is pinned in `calendarPickerAdapter.test`.
 */
import React from "react";
import { Modal } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";
import type { CalendarDateValue } from "@/src/shared/calendar/calendar.types";
import { CalendarPickerModal } from "./CalendarPickerModal";

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

// The day the capture double "taps": 2026-10-26 local = ۴ آبان ۱۴۰۵.
const MOCK_SELECTED_GREGORIAN = () => new Date(2026, 9, 26, 0, 0, 0, 0);

let mockPickerProps: Record<string, any> | null = null;
jest.mock("react-native-ui-datepicker", () => ({
  __esModule: true,
  default: (props: Record<string, any>) => {
    mockPickerProps = props;
    const { Pressable, Text, View } =
      jest.requireActual<typeof import("react-native")>("react-native");
    return (
      <View testID="ui-datepicker-double">
        {props.components?.IconPrev}
        {props.components?.MonthSelector?.({
          text: "آبان",
          isOpen: false,
          onPress: () => {},
        })}
        {props.components?.YearSelector?.({
          year: "۱۴۰۵",
          yearRange: "۱۴۰۴ - ۱۴۱۵",
          isOpen: false,
          onPress: () => {},
        })}
        {props.components?.IconNext}
        <Pressable
          testID="mock-select-day"
          onPress={() => props.onChange({ date: MOCK_SELECTED_GREGORIAN() })}
        >
          <Text>روز ساختگی</Text>
        </Pressable>
      </View>
    );
  },
}));

const jalali = (year: number, month: number, day: number): CalendarDateValue => ({
  year,
  month,
  day,
  calendarType: "jalali",
});

type Handlers = { onCancel: jest.Mock; onConfirm: jest.Mock };

function openPicker(value?: CalendarDateValue, visible = true) {
  const handlers: Handlers = { onCancel: jest.fn(), onConfirm: jest.fn() };
  const view = render(
    <CalendarPickerModal
      visible={visible}
      value={value}
      onCancel={handlers.onCancel}
      onConfirm={handlers.onConfirm}
    />,
  );
  return { ...handlers, rerender: view.rerender };
}

const confirm = () => fireEvent.press(screen.getByLabelText("تأیید تاریخ"));
const selectMockDay = () => fireEvent.press(screen.getByTestId("mock-select-day"));

beforeEach(() => {
  mockPickerProps = null;
  mockCurrentTheme = lightTheme;
});

afterEach(() => {
  jest.useRealTimers();
});

describe("library configuration", () => {
  it("configures Jalali explicitly — calendar, fa locale, Persian numerals, Saturday start, no time picker", () => {
    openPicker(jalali(1373, 5, 12));
    expect(mockPickerProps).toMatchObject({
      mode: "single",
      calendar: "jalali",
      locale: "fa",
      numerals: "arabext",
      firstDayOfWeek: 6,
      timePicker: false,
      showOutsideDays: false,
      initialView: "day",
    });
    // No invented business constraints: the legacy picker had no min/max.
    expect(mockPickerProps!.minDate).toBeUndefined();
    expect(mockPickerProps!.maxDate).toBeUndefined();
    expect(mockPickerProps!.disabledDates).toBeUndefined();
  });

  it("hands the library a local-noon Date on the equivalent Gregorian day", () => {
    openPicker(jalali(1373, 5, 12));
    const date = mockPickerProps!.date as Date;
    expect([
      date.getFullYear(),
      date.getMonth() + 1,
      date.getDate(),
      date.getHours(),
    ]).toEqual([1994, 8, 3, 12]);
  });

  it("styles the library from the app theme tokens in both appearances", () => {
    openPicker(jalali(1405, 8, 3));
    expect(mockPickerProps!.styles.selected.backgroundColor).toBe(
      lightTheme.colors.action.primary,
    );

    mockCurrentTheme = darkTheme;
    openPicker(jalali(1405, 8, 3));
    expect(mockPickerProps!.styles.selected.backgroundColor).toBe(
      darkTheme.colors.action.primary,
    );
  });

  it("renders the Persian month/year selectors with accessible labels", () => {
    openPicker(jalali(1405, 8, 3));
    expect(screen.getByLabelText("انتخاب ماه — ماه فعلی آبان")).toBeTruthy();
    expect(screen.getByLabelText("انتخاب سال — سال فعلی ۱۴۰۵")).toBeTruthy();
  });
});

describe("draft, confirm and cancel", () => {
  it("confirms the incoming value unchanged when nothing is picked", () => {
    const handlers = openPicker(jalali(1373, 5, 12));
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledTimes(1);
    expect(handlers.onConfirm).toHaveBeenCalledWith(jalali(1373, 5, 12));
  });

  it("keeps a picked day as a draft until تأیید, then emits the Jalali value", () => {
    const handlers = openPicker(jalali(1373, 5, 12));
    selectMockDay();
    expect(handlers.onConfirm).not.toHaveBeenCalled();
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith(jalali(1405, 8, 4));
  });

  it("cancel emits the dismissal only, never a value", () => {
    const handlers = openPicker(jalali(1373, 5, 12));
    selectMockDay();
    fireEvent.press(screen.getByLabelText("لغو"));
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onConfirm).not.toHaveBeenCalled();
  });

  it("backdrop tap and Android back behave exactly like cancel", () => {
    const handlers = openPicker(jalali(1373, 5, 12));
    selectMockDay();
    fireEvent.press(screen.getByLabelText("بستن"));
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onConfirm).not.toHaveBeenCalled();

    const modal = screen.UNSAFE_getByType(Modal);
    act(() => modal.props.onRequestClose?.());
    expect(handlers.onCancel).toHaveBeenCalledTimes(2);
    expect(handlers.onConfirm).not.toHaveBeenCalled();
  });

  it("«بازگشت به امروز» moves the draft to today without confirming", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 9, 25, 9, 30));
    const handlers = openPicker(jalali(1373, 5, 12));
    fireEvent.press(screen.getByLabelText("بازگشت به امروز"));
    expect(handlers.onConfirm).not.toHaveBeenCalled();
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith(jalali(1405, 8, 3));
  });
});

describe("seeding", () => {
  it("opens on today when there is no value", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 9, 25, 9, 30));
    const handlers = openPicker(undefined);
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith(jalali(1405, 8, 3));
  });

  it("opens unselected for an invalid value and keeps تأیید disabled until a day is picked", () => {
    const handlers = openPicker(jalali(1404, 12, 30)); // 30 Esfand, not a leap year
    expect(mockPickerProps!.date).toBeUndefined();
    expect(screen.getByLabelText("تأیید تاریخ").props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
    confirm();
    expect(handlers.onConfirm).not.toHaveBeenCalled();

    selectMockDay();
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith(jalali(1405, 8, 4));
  });

  it("ignores a new value from a re-rendering parent while open, and re-seeds on reopen", () => {
    const handlers = openPicker(jalali(1373, 5, 12));
    selectMockDay();

    handlers.rerender(
      <CalendarPickerModal
        visible
        value={jalali(1400, 1, 1)}
        onCancel={handlers.onCancel}
        onConfirm={handlers.onConfirm}
      />,
    );
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith(jalali(1405, 8, 4));

    handlers.rerender(
      <CalendarPickerModal
        visible={false}
        value={jalali(1400, 1, 1)}
        onCancel={handlers.onCancel}
        onConfirm={handlers.onConfirm}
      />,
    );
    handlers.rerender(
      <CalendarPickerModal
        visible
        value={jalali(1400, 1, 1)}
        onCancel={handlers.onCancel}
        onConfirm={handlers.onConfirm}
      />,
    );
    confirm();
    expect(handlers.onConfirm).toHaveBeenLastCalledWith(jalali(1400, 1, 1));
  });

  it("renders no picker session while hidden", () => {
    openPicker(jalali(1373, 5, 12), false);
    expect(screen.queryByTestId("ui-datepicker-double")).toBeNull();
    expect(screen.queryByLabelText("تأیید تاریخ")).toBeNull();
  });
});
