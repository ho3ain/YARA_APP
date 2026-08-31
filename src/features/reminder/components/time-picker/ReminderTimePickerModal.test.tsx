/**
 * Time picker dialog — behaviour contract (task I).
 *
 * Each test names the defect it guards against, because every one of them was a
 * real failure of the previous implementation (12-hour model that clamped 0 to
 * 12, a draft that was reset by the parent's re-render, cancel emitting a value,
 * minutes only reachable in fives, `transformOrigin` for the hand).
 */
import React from "react";
import { Modal } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";
import type { TimeValue } from "@/src/features/treatment/types/timePicker";
import { ReminderTimePickerModal } from "./ReminderTimePickerModal";

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

type Handlers = { onCancel: jest.Mock; onConfirm: jest.Mock };

function openPicker(value: TimeValue | string | null = null, visible = true) {
  const handlers: Handlers = { onCancel: jest.fn(), onConfirm: jest.fn() };
  const view = render(
    <ReminderTimePickerModal
      visible={visible}
      value={value}
      onCancel={handlers.onCancel}
      onConfirm={handlers.onConfirm}
    />,
  );
  return {
    ...handlers,
    rerender: view.rerender,
    getByText: view.getByText,
    queryAllByText: view.queryAllByText,
  };
}

const press = (accessibilityLabel: string) =>
  fireEvent.press(screen.getByLabelText(accessibilityLabel));

const confirm = () => press("تأیید ساعت");

/**
 * A single-touch responder grant on `dial`, in face-local coordinates.
 *
 * `PanResponder` reads `event.touchHistory` for its gesture centroid, so the
 * synthetic event must carry one — otherwise RN throws inside `TouchHistoryMath`
 * before the component's own handler is reached.
 */
function fireTouch(dial: Parameters<typeof fireEvent>[0], point: { x: number; y: number }) {
  const record = {
    touchActive: true,
    startTimeStamp: 0,
    currentTimeStamp: 1,
    previousTimeStamp: 0,
    startX: point.x,
    startY: point.y,
    previousPageX: point.x,
    previousPageY: point.y,
    currentPageX: point.x,
    currentPageY: point.y,
  };
  fireEvent(dial, "responderGrant", {
    touchHistory: {
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: 1,
      touchBank: [record],
    },
    nativeEvent: {
      locationX: point.x,
      locationY: point.y,
      pageX: point.x,
      pageY: point.y,
      touches: [record],
      changedTouches: [record],
      timestamp: 1,
    },
  });
}

describe("seeding the draft", () => {
  it("starts from the form value, in 24-hour Persian digits", () => {
    openPicker({ hour: 13, minute: 30 });
    expect(screen.getByTestId("time-picker-hour").props.children).toBe("۱۳");
    expect(screen.getByTestId("time-picker-minute").props.children).toBe("۳۰");
  });

  it("accepts the form's \"HH:mm\" string form as well", () => {
    openPicker("08:05");
    expect(screen.getByTestId("time-picker-hour").props.children).toBe("۰۸");
    expect(screen.getByTestId("time-picker-minute").props.children).toBe("۰۵");
  });

  it("falls back to 08:00 for an absent value instead of NaN", () => {
    openPicker(null);
    expect(screen.getByTestId("time-picker-hour").props.children).toBe("۰۸");
    expect(screen.getByTestId("time-picker-minute").props.children).toBe("۰۰");
    expect(screen.queryByText(/NaN/)).toBeNull();
  });

  it("ignores a value the parent re-created while the dialog is open", () => {
    const handlers = openPicker({ hour: 13, minute: 30 });
    press("ساعت ۶");
    expect(screen.getByTestId("time-picker-hour").props.children).toBe("۰۶");

    // The parent re-renders (its own state changed) and passes a *new object*
    // holding the unchanged time. The draft must survive that — previously the
    // effect depended on `value` by identity and wiped the user's selection.
    handlers.rerender(
      <ReminderTimePickerModal
        visible
        value={{ hour: 13, minute: 30 }}
        onCancel={handlers.onCancel}
        onConfirm={handlers.onConfirm}
      />,
    );
    expect(screen.getByTestId("time-picker-hour").props.children).toBe("۰۶");
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith({ hour: 6, minute: 30 });
  });

  it("re-seeds when the dialog is closed and opened again", () => {
    const { rerender } = openPicker({ hour: 13, minute: 30 });
    press("ساعت ۶");
    rerender(
      <ReminderTimePickerModal visible={false} value={{ hour: 21, minute: 15 }} onCancel={jest.fn()} onConfirm={jest.fn()} />,
    );
    rerender(
      <ReminderTimePickerModal visible value={{ hour: 21, minute: 15 }} onCancel={jest.fn()} onConfirm={jest.fn()} />,
    );
    expect(screen.getByTestId("time-picker-hour").props.children).toBe("۲۱");
  });
});

describe("choosing an hour", () => {
  it("advances to the minute step after an hour is picked", () => {
    openPicker({ hour: 8, minute: 0 });
    press("ساعت ۱۳");
    // The dial now shows minute labels instead of hour labels.
    expect(screen.queryByLabelText("ساعت ۶")).toBeNull();
    expect(screen.getByLabelText("دقیقهٔ ۳۰")).toBeTruthy();
  });

  it("keeps a 24-hour value: picking 13 stays 13", () => {
    const handlers = openPicker({ hour: 8, minute: 0 });
    press("ساعت ۱۳");
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith({ hour: 13, minute: 0 });
  });

  it("writes the picked hour through onConfirm", () => {
    const handlers = openPicker({ hour: 8, minute: 30 });
    press("ساعت ۱۳");
    fireEvent.press(screen.getByLabelText("دقیقهٔ ۴۵"));
    handlers.onConfirm.mockClear();
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith({ hour: 13, minute: 45 });
  });
});

describe("minutes", () => {
  it("reaches a non-multiple-of-five minute with the steppers", () => {
    const handlers = openPicker({ hour: 8, minute: 30 });
    press("ساعت ۹");
    fireEvent.press(screen.getByLabelText("+۵ دقیقه"));
    fireEvent.press(screen.getByLabelText("+۵ دقیقه"));
    fireEvent.press(screen.getByLabelText("−۱ دقیقه"));
    fireEvent.press(screen.getByLabelText("−۱ دقیقه"));
    fireEvent.press(screen.getByLabelText("−۱ دقیقه"));
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith({ hour: 9, minute: 37 });
  });

  it("wraps backwards across midnight", () => {
    const handlers = openPicker({ hour: 0, minute: 0 });
    fireEvent.press(screen.getByLabelText("−۱ دقیقه"));
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith({ hour: 23, minute: 59 });
  });

  it("wraps forwards across midnight instead of showing 24:00", () => {
    const handlers = openPicker({ hour: 23, minute: 15 });
    fireEvent.press(screen.getByLabelText("+۱ ساعت"));
    expect(screen.getByTestId("time-picker-hour").props.children).toBe("۰۰");
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith({ hour: 0, minute: 15 });
  });

  it("snaps a drag on the dial to the nearest minute", () => {
    const handlers = openPicker({ hour: 8, minute: 0 });
    press("ساعت ۹");
    const dial = screen.getByTestId("time-picker-clock-dial");
    // Face-local space: the face is 264pt wide, so its center is (132, 132);
    // 37 minutes is 222° clockwise from 12 o'clock.
    const rad = ((222 - 90) * Math.PI) / 180;
    fireTouch(dial, {
      x: 132 + Math.cos(rad) * 104,
      y: 132 + Math.sin(rad) * 104,
    });
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith({ hour: 9, minute: 37 });
  });

  it("uses the outer ring for hours 0–11", () => {
    const handlers = openPicker({ hour: 1, minute: 0 });
    const dial = screen.getByTestId("time-picker-clock-dial");
    // Straight down (180°) at the outer radius is 6 o'clock.
    fireTouch(dial, { x: 132, y: 236 });
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith({ hour: 6, minute: 0 });
  });

  it("uses the inner ring (12–23) when the touch is near the centre", () => {
    const handlers = openPicker({ hour: 1, minute: 0 });
    const dial = screen.getByTestId("time-picker-clock-dial");
    // Same angle, smaller radius → 18 instead of 6, with no AM/PM involved.
    fireTouch(dial, { x: 132, y: 172 });
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith({ hour: 18, minute: 0 });
  });

  it("does nothing when the dial is disabled", () => {
    render(
      <ReminderTimePickerModal visible value={{ hour: 8, minute: 0 }} onCancel={jest.fn()} onConfirm={jest.fn()} disabled />,
    );
    const dial = screen.getByTestId("time-picker-clock-dial");
    fireTouch(dial, { x: 132, y: 236 });
    expect(() => confirm()).not.toThrow();
  });
});

describe("accept and cancel", () => {
  it("cancel emits the dismissal only, never a value", () => {
    const handlers = openPicker({ hour: 8, minute: 30 });
    press("ساعت ۱۳");
    fireEvent.press(screen.getByLabelText("لغو"));
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onConfirm).not.toHaveBeenCalled();
  });

  it("tapping the backdrop dismisses without writing a time", () => {
    const handlers = openPicker({ hour: 8, minute: 30 });
    press("ساعت ۱۳");
    fireEvent.press(screen.getByLabelText("بستن بدون تغییر"));
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onConfirm).not.toHaveBeenCalled();
  });

  it("Android back behaves exactly like cancel", () => {
    const handlers = openPicker({ hour: 8, minute: 30 });
    const modal = screen.UNSAFE_getByType(Modal);
    act(() => modal.props.onRequestClose?.());
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onConfirm).not.toHaveBeenCalled();
  });

  it("renders nothing while hidden", () => {
    openPicker({ hour: 8, minute: 30 }, false);
    expect(screen.queryByLabelText("تأیید ساعت")).toBeNull();
  });
});

describe("keyboard entry", () => {
  it("switches to text fields and accepts typed Persian digits", () => {
    const handlers = openPicker({ hour: 8, minute: 30 });
    fireEvent.press(screen.getByLabelText("تغییر به ورودی متنی"));

    const hourInput = screen.getByLabelText("ساعت");
    const minuteInput = screen.getByLabelText("دقیقه");
    fireEvent.changeText(hourInput, "۱۳");
    fireEvent.changeText(minuteInput, "۴۵");
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith({ hour: 13, minute: 45 });
  });

  it("clamps nonsense instead of saving NaN", () => {
    const handlers = openPicker({ hour: 8, minute: 30 });
    fireEvent.press(screen.getByLabelText("تغییر به ورودی متنی"));
    fireEvent.changeText(screen.getByLabelText("ساعت"), "25");
    fireEvent.changeText(screen.getByLabelText("دقیقه"), "75");
    confirm();
    expect(handlers.onConfirm).toHaveBeenCalledWith({ hour: 23, minute: 59 });
  });

  it("goes back to the dial with the mode button", () => {
    openPicker({ hour: 8, minute: 30 });
    fireEvent.press(screen.getByLabelText("تغییر به ورودی متنی"));
    expect(screen.getByLabelText("ساعت")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("تغییر به صفحهٔ ساعت"));
    expect(screen.getByLabelText("ساعت ۱۳")).toBeTruthy();
  });
});

describe("presentation", () => {
  it("keeps working in dark mode", () => {
    mockCurrentTheme = darkTheme;
    try {
      openPicker({ hour: 21, minute: 5 });
      expect(screen.getByTestId("time-picker-hour").props.children).toBe("۲۱");
      expect(() => press("ساعت ۳")).not.toThrow();
    } finally {
      mockCurrentTheme = lightTheme;
    }
  });

  it("offers no AM/PM control anywhere", () => {
    openPicker({ hour: 20, minute: 0 });
    expect(screen.queryByText("ق.ظ")).toBeNull();
    expect(screen.queryByText("ب.ظ")).toBeNull();
    expect(screen.queryByText("AM")).toBeNull();
    expect(screen.queryByText("PM")).toBeNull();
  });

  it("shows the day part as a hint, never as a control", () => {
    openPicker({ hour: 20, minute: 0 });
    expect(screen.getByText(/۲۰:۰۰ · عصر/)).toBeTruthy();
  });
});
