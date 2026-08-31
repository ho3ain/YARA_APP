/**
 * Time-picker integration: the field itself, and every place the Medication
 * Wizard wires it (task I).
 *
 * These are regression tests for the defects that made the wizard's time entry
 * unusable: `onPress` handlers that wrote a hardcoded `"08:00"`, a `onChange`
 * contract the copies disagreed on, a dose list that could not be edited or
 * shortened, and `NaN` reaching the stored schedule.
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { CyclicForm } from "../patterns/CyclicForm";
import { IntervalForm } from "../patterns/IntervalForm";
import { OnceDailyForm } from "../patterns/OnceDailyForm";
import { TimesPerDayForm } from "../patterns/TimesPerDayForm";
import { TwiceDailyForm } from "../patterns/TwiceDailyForm";
import { WeekdaysForm } from "../patterns/WeekdaysForm";
import type {
  CyclicPattern,
  IntervalPattern,
  OnceDailyPattern,
  TimesPerDayPattern,
  TwiceDailyPattern,
  WeekdaysPattern,
} from "../types/pattern.types";

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

/** Open the dialog of the field whose accessible label matches `fieldLabel`. */
function openField(fieldLabel: RegExp) {
  fireEvent.press(screen.getByLabelText(fieldLabel));
}

/** Pick `hour`/`minute` on the dial, then press ✓. */
function pickTime(hour: number, minute: number) {
  fireEvent.press(screen.getByLabelText(`ساعت ${persian(hour)}`));
  const minuteLabel = `دقیقهٔ ${persian(minute)}`;
  const exact = screen.queryByLabelText(minuteLabel);
  if (exact) {
    fireEvent.press(exact);
  } else {
    // Not a 5-minute mark: step from the nearest labelled minute.
    fireEvent.press(screen.getByLabelText(`دقیقهٔ ${persian(Math.floor(minute / 5) * 5)}`));
    for (let i = Math.floor(minute / 5) * 5; i < minute; i += 1) {
      fireEvent.press(screen.getByLabelText("+۱ دقیقه"));
    }
  }
  fireEvent.press(screen.getByLabelText("تأیید ساعت"));
}

function persian(value: number): string {
  return String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

describe("OnceDaily", () => {
  it("writes the picked time back to the pattern (not a hardcoded 08:00)", () => {
    const onChange = jest.fn();
    render(
      <OnceDailyForm
        value={{ type: "onceDaily", time: "09:15" }}
        onChange={onChange}
        onValidationChange={jest.fn()}
      />,
    );

    openField(/^زمان مصرف: ۰۹:۱۵/);
    pickTime(13, 45);

    expect(onChange).toHaveBeenCalledWith({ type: "onceDaily", time: "13:45" });
  });

  it("keeps the previous value when the dialog is cancelled", () => {
    const onChange = jest.fn();
    render(
      <OnceDailyForm value={{ type: "onceDaily", time: "09:15" }} onChange={onChange} />,
    );
    openField(/^زمان مصرف/);
    fireEvent.press(screen.getByLabelText("ساعت ۱۳"));
    fireEvent.press(screen.getByLabelText("لغو"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("reports validity from the real format, and shows the error", () => {
    const onValidationChange = jest.fn();
    render(
      <OnceDailyForm
        value={{ type: "onceDaily", time: "" as unknown as string }}
        onChange={jest.fn()}
        onValidationChange={onValidationChange}
      />,
    );
    expect(onValidationChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByText("زمان معتبری انتخاب کنید")).toBeTruthy();

    render(
      <OnceDailyForm
        value={{ type: "onceDaily", time: "07:00" }}
        onChange={jest.fn()}
        onValidationChange={onValidationChange}
      />,
    );
    expect(onValidationChange).toHaveBeenLastCalledWith(true);
  });
});

describe("TwiceDaily", () => {
  it("edits each slot independently", () => {
    const onChange = jest.fn();
    render(
      <TwiceDailyForm
        value={{ type: "twiceDaily", times: ["08:00", "20:00"] }}
        onChange={onChange}
      />,
    );

    openField(/^ساعت: ۲۰:۰۰/);
    pickTime(21, 30);
    expect(onChange).toHaveBeenCalledWith({
      type: "twiceDaily",
      times: ["08:00", "21:30"],
    });
  });

  it("defaults missing slots to morning and evening instead of blank", () => {
    const onChange = jest.fn();
    const onValidationChange = jest.fn();
    render(
      <TwiceDailyForm
        value={{ type: "twiceDaily", times: [] as unknown as TwiceDailyPattern["times"] }}
        onChange={onChange}
        onValidationChange={onValidationChange}
      />,
    );
    expect(screen.getByText("۰۸:۰۰")).toBeTruthy();
    expect(screen.getByText("۲۰:۰۰")).toBeTruthy();
    expect(onValidationChange).toHaveBeenLastCalledWith(true);
  });
});

describe("Weekdays", () => {
  it("keeps the weekday selection when the time changes", () => {
    const onChange = jest.fn();
    render(
      <WeekdaysForm
        value={{ type: "weekdays", weekdays: [0, 2], time: "07:30" }}
        onChange={onChange}
      />,
    );
    openField(/^زمان: ۰۷:۳۰/);
    pickTime(8, 15);
    expect(onChange).toHaveBeenCalledWith({
      type: "weekdays",
      weekdays: [0, 2],
      time: "08:15",
    });
  });
});

describe("Interval", () => {
  it("edits the start time and keeps the interval", () => {
    const onChange = jest.fn();
    render(
      <IntervalForm
        value={{ type: "interval", everyHours: 6, startTime: "06:00" }}
        onChange={onChange}
      />,
    );
    openField(/^شروع از ساعت: ۰۶:۰۰/);
    pickTime(7, 45);
    expect(onChange).toHaveBeenCalledWith({
      type: "interval",
      everyHours: 6,
      startTime: "07:45",
    });
  });
});

describe("TimesPerDay list editing", () => {
  it("edits an existing row in place", () => {
    const onChange = jest.fn();
    render(
      <TimesPerDayForm
        value={{ type: "timesPerDay", times: ["08:00", "14:00", "20:00"] }}
        onChange={onChange}
      />,
    );
    openField(/^ساعت مصرف ۲: ۱۴:۰۰/);
    pickTime(15, 30);
    expect(onChange).toHaveBeenCalledWith({
      type: "timesPerDay",
      times: ["08:00", "15:30", "20:00"],
    });
  });

  it("adds a new, non-duplicate time", () => {
    // Pinned so the default slot is predictable: 10:05 → next :15 slot = 10:15.
    jest.useFakeTimers().setSystemTime(new Date("2026-08-31T10:05:00"));
    const onChange = jest.fn();
    render(
      <TimesPerDayForm value={{ type: "timesPerDay", times: ["08:00", "14:00"] }} onChange={onChange} />,
    );
    fireEvent.press(screen.getByText("افزودن ساعت"));
    const added = (onChange.mock.calls[0][0] as TimesPerDayPattern).times;
    expect(added).toHaveLength(3);
    expect(new Set(added).size).toBe(3);
    // Sorted chronologically, and the new row is *today's* next slot — not the
    // old hardcoded "08:00" that duplicated the first row.
    expect(added).toEqual(["08:00", "10:15", "14:00"]);
    jest.useRealTimers();
  });

  it("removes a row — previously the editor never rendered a remove control", () => {
    const onChange = jest.fn();
    render(
      <TimesPerDayForm value={{ type: "timesPerDay", times: ["08:00", "14:00"] }} onChange={onChange} />,
    );
    fireEvent.press(screen.getByLabelText("حذف ساعت ۱"));
    expect(onChange).toHaveBeenCalledWith({ type: "timesPerDay", times: ["14:00"] });
  });

  it("asks for at least one time before it is considered valid", () => {
    const onValidationChange = jest.fn();
    render(
      <TimesPerDayForm
        value={{ type: "timesPerDay", times: [] }}
        onChange={jest.fn()}
        onValidationChange={onValidationChange}
      />,
    );
    expect(onValidationChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByText(/هنوز ساعتی انتخاب نشده/)).toBeTruthy();
  });
});

describe("Cyclic", () => {
  it("edits its dose times alongside the cycle lengths", () => {
    const onChange = jest.fn();
    render(
      <CyclicForm
        value={{ type: "cyclic", onDays: 21, offDays: 7, times: ["09:00"] }}
        onChange={onChange}
      />,
    );
    openField(/^ساعت: ۰۹:۰۰/);
    pickTime(10, 20);
    expect(onChange).toHaveBeenCalledWith({
      type: "cyclic",
      onDays: 21,
      offDays: 7,
      times: ["10:20"],
    });
  });
});
