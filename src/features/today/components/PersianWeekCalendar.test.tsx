/**
 * PersianWeekCalendar — comprehensive audit & regression test suite.
 *
 * Verifies:
 * - Single-week swipe transitions (no skipping 2 weeks)
 * - Multi-tap arrow navigation reliability (no locking/freezing)
 * - Bidirectional transitions (prev/next alternating)
 * - Full date math & Persian calendar Jalali rules
 */
import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { AppState, LayoutAnimation, StyleSheet } from "react-native";

import {
  PersianWeekCalendar,
  startOfWeek,
  addDays,
  sameDay,
  isDateInWeek,
} from "./PersianWeekCalendar";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

// 2026-01-10 is Saturday (20 Dey 1404)
const SELECTED = new Date(2026, 0, 10, 10, 0, 0);

function renderStrip(overrides: Partial<React.ComponentProps<typeof PersianWeekCalendar>> = {}) {
  const onSelectDate = jest.fn();
  const onGoToToday = jest.fn();
  const utils = render(
    <PersianWeekCalendar
      selectedDate={SELECTED}
      onSelectDate={onSelectDate}
      onGoToToday={onGoToToday}
      {...overrides}
    />,
  );
  return { ...utils, onSelectDate, onGoToToday };
}

function layOutStrip(width = 320) {
  act(() => {
    fireEvent(screen.getByTestId("today-week-pager"), "layout", {
      nativeEvent: { layout: { width, height: 72 } },
    });
  });
}

describe("PersianWeekCalendar date math", () => {
  it("calculates Saturday as the start of the Persian week for every day of the week", () => {
    expect(startOfWeek(new Date(2026, 0, 10)).getDate()).toBe(10);
    expect(startOfWeek(new Date(2026, 0, 11)).getDate()).toBe(10);
    expect(startOfWeek(new Date(2026, 0, 16)).getDate()).toBe(10);
    expect(startOfWeek(new Date(2026, 0, 17)).getDate()).toBe(17);
  });

  it("handles month and leap-year boundaries correctly", () => {
    const feb29 = new Date(2024, 1, 29);
    const nextDay = addDays(feb29, 1);
    expect(nextDay.getMonth()).toBe(2);
    expect(nextDay.getDate()).toBe(1);

    const nowruz = new Date(2026, 2, 21);
    expect(isDateInWeek(nowruz, startOfWeek(nowruz))).toBe(true);
  });

  it("compares local calendar days reliably without timezone drift", () => {
    const d1 = new Date(2026, 5, 15, 2, 30);
    const d2 = new Date(2026, 5, 15, 23, 45);
    const d3 = new Date(2026, 5, 16, 1, 0);
    expect(sameDay(d1, d2)).toBe(true);
    expect(sameDay(d1, d3)).toBe(false);
  });
});

describe("PersianWeekCalendar Navigation & Bug Regressions", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("prints the SELECTED day in full, above the strip", () => {
    renderStrip();
    const label = screen.getByTestId("today-date-label");
    expect(within(label).getByText("۲۰ دی ۱۴۰۴")).toBeTruthy();
  });

  it("keeps date label outside sliding strip", () => {
    renderStrip();
    const strip = screen.getByTestId("today-week-strip");
    expect(within(strip).queryByTestId("today-date-label")).toBeNull();
    expect(screen.getByTestId("today-date-label")).toBeTruthy();
  });

  /* ------------------------------------------------------------------------ */
  /* REGRESSION: BUG 1 — Swipe shifts EXACTLY ONE week (never 2 weeks)        */
  /* ------------------------------------------------------------------------ */

  it("BUG 1 FIX: swiping left advances by EXACTLY one week (+7 days)", () => {
    renderStrip();
    layOutStrip(320);

    // Initial week data: [Jan 3, Jan 10, Jan 17]
    const list = screen.getByTestId("today-week-strip");
    expect(((list.props.data as Date[])[1]).getDate()).toBe(10);

    // Swipe forward to page 2 (offset 640)
    act(() => {
      fireEvent(list, "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 640, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });

    // New center page MUST be Jan 17 (+7 days), NOT Jan 24 (+14 days)
    const updatedWeeks = screen.getByTestId("today-week-strip").props.data as Date[];
    expect(updatedWeeks[1].getDate()).toBe(17);
    expect(updatedWeeks[0].getDate()).toBe(10);
    expect(updatedWeeks[2].getDate()).toBe(24);
  });

  it("BUG 1 FIX: swiping right recedes by EXACTLY one week (-7 days)", () => {
    renderStrip();
    layOutStrip(320);

    const list = screen.getByTestId("today-week-strip");

    // Swipe backward to page 0 (offset 0)
    act(() => {
      fireEvent(list, "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 0, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });

    // New center page MUST be Jan 3 (-7 days)
    const updatedWeeks = screen.getByTestId("today-week-strip").props.data as Date[];
    expect(updatedWeeks[1].getDate()).toBe(3);
    expect(updatedWeeks[2].getDate()).toBe(10);
  });

  it("BUG 1 FIX: multiple consecutive swipes each advance by exactly 7 days", () => {
    renderStrip();
    layOutStrip(320);

    const list = screen.getByTestId("today-week-strip");

    // First swipe (+7d -> Jan 17)
    act(() => {
      fireEvent(list, "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 640, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    expect(((screen.getByTestId("today-week-strip").props.data as Date[])[1]).getDate()).toBe(17);

    // Second swipe (+7d -> Jan 24)
    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 640, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    expect(((screen.getByTestId("today-week-strip").props.data as Date[])[1]).getDate()).toBe(24);

    // Third swipe backward (-7d -> Jan 17)
    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 0, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    expect(((screen.getByTestId("today-week-strip").props.data as Date[])[1]).getDate()).toBe(17);
  });

  /* ------------------------------------------------------------------------ */
  /* REGRESSION: BUG 2 — Arrow navigation NEVER locks                         */
  /* ------------------------------------------------------------------------ */

  it("BUG 2 FIX: tapping arrow buttons multiple consecutive times works continuously without locking", () => {
    renderStrip();
    layOutStrip(320);

    const nextBtn = screen.getByTestId("today-week-next");

    // 1st Tap Next -> Jan 17
    fireEvent.press(nextBtn);
    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 640, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    expect(((screen.getByTestId("today-week-strip").props.data as Date[])[1]).getDate()).toBe(17);

    // 2nd Tap Next -> Jan 24 (Must NOT be locked!)
    fireEvent.press(screen.getByTestId("today-week-next"));
    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 640, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    expect(((screen.getByTestId("today-week-strip").props.data as Date[])[1]).getDate()).toBe(24);

    // 3rd Tap Prev -> Jan 17 (Must NOT be locked!)
    fireEvent.press(screen.getByTestId("today-week-prev"));
    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 0, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    expect(((screen.getByTestId("today-week-strip").props.data as Date[])[1]).getDate()).toBe(17);

    // 4th Tap Prev -> Jan 10
    fireEvent.press(screen.getByTestId("today-week-prev"));
    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 0, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    expect(((screen.getByTestId("today-week-strip").props.data as Date[])[1]).getDate()).toBe(10);
  });

  it("interleaved swipe and arrow navigation work smoothly together", () => {
    renderStrip();
    layOutStrip(320);

    // Swipe to next week -> Jan 17
    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 640, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    expect(((screen.getByTestId("today-week-strip").props.data as Date[])[1]).getDate()).toBe(17);

    // Arrow to next week -> Jan 24
    fireEvent.press(screen.getByTestId("today-week-next"));
    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 640, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    expect(((screen.getByTestId("today-week-strip").props.data as Date[])[1]).getDate()).toBe(24);

    // Swipe backward -> Jan 17
    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 0, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });
    expect(((screen.getByTestId("today-week-strip").props.data as Date[])[1]).getDate()).toBe(17);
  });

  it("selects Saturday (first day) and Friday (last day) accurately", () => {
    const { onSelectDate } = renderStrip();
    // 20 is Saturday (Jan 10)
    fireEvent.press(screen.getByText("۲۰"));
    expect(onSelectDate).toHaveBeenCalledTimes(1);
    expect((onSelectDate.mock.calls[0][0] as Date).getDate()).toBe(10);

    // 26 is Friday (Jan 16)
    fireEvent.press(screen.getByText("۲۶"));
    expect(onSelectDate).toHaveBeenCalledTimes(2);
    expect((onSelectDate.mock.calls[1][0] as Date).getDate()).toBe(16);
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

  it("watchdog timer unlocks transition when momentum event is dropped", () => {
    renderStrip();
    layOutStrip(320);

    // Arrow tap
    fireEvent.press(screen.getByTestId("today-week-next"));

    // Advance past watchdog (400ms)
    act(() => {
      jest.advanceTimersByTime(450);
    });

    // Pager should be unlocked and ready for next action
    expect(screen.getByTestId("today-week-next").props.accessibilityState?.disabled).toBeFalsy();
  });

  it("subscribes and refreshes today state on AppState active event", () => {
    let appStateListener: ((state: string) => void) | undefined;
    const addListenerSpy = jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((type: string, listener: any) => {
        if (type === "change") appStateListener = listener;
        return { remove: jest.fn() } as any;
      });

    renderStrip();
    expect(addListenerSpy).toHaveBeenCalledWith("change", expect.any(Function));

    act(() => {
      if (appStateListener) appStateListener("active");
    });

    expect(screen.getByTestId("today-day-picker")).toBeTruthy();
    addListenerSpy.mockRestore();
  });
});

describe("PersianWeekCalendar subject-timezone today (ف۵)", () => {
  it("uses todayDayKey instead of the device date for today detection", () => {
    const spy = jest
      .spyOn(AppState, "addEventListener")
      .mockReturnValue({ remove: jest.fn() } as any);
    const selected = new Date(2026, 4, 11, 9, 0, 0);
    const { rerender } = render(
      <PersianWeekCalendar
        selectedDate={selected}
        onSelectDate={jest.fn()}
        onGoToToday={jest.fn()}
        todayDayKey="2026-05-11"
      />,
    );
    layOutStrip();
    expect(screen.queryByTestId("today-week-return")).toBeNull();

    rerender(
      <PersianWeekCalendar
        selectedDate={selected}
        onSelectDate={jest.fn()}
        onGoToToday={jest.fn()}
        todayDayKey="2026-05-10"
      />,
    );
    layOutStrip();
    expect(screen.getByTestId("today-week-return")).toBeTruthy();
    spy.mockRestore();
  });
});

describe("PersianWeekCalendar — FEAT-002 T-01..T-06", () => {
  let appStateSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    // The subject-timezone suite above restores its AppState spy, after
    // which the RN mock returns no subscription; re-stub it for cleanup.
    appStateSpy = jest
      .spyOn(AppState, "addEventListener")
      .mockReturnValue({ remove: jest.fn() } as never);
  });

  afterEach(() => {
    appStateSpy.mockRestore();
    jest.useRealTimers();
  });

  it("T-01: first render opens on the centre page (the selected/current week)", () => {
    renderStrip();
    const strip = screen.getByTestId("today-week-strip");
    expect(strip.props.initialScrollIndex).toBe(1);
    // Centre page (index 1) is the week containing the selected day (Jan 10).
    expect(((strip.props.data as Date[])[1]).getDate()).toBe(10);
  });

  it("T-05: prev/next arrows are anchored to the component edges, date centered", () => {
    renderStrip();
    const picker = screen.getByTestId("today-day-picker");
    const headerRow = picker.props.children[0] as unknown as {
      props: { style: unknown };
    };
    const flat = StyleSheet.flatten(headerRow.props.style as never) as {
      justifyContent?: string;
      flexDirection?: string;
      width?: string;
    };
    expect(flat.justifyContent).toBe("space-between");
    expect(flat.flexDirection).toBe("row-reverse");
    expect(flat.width).toBe("100%");
    // Both arrow buttons still exist with their original identities.
    expect(screen.getByTestId("today-week-next")).toBeTruthy();
    expect(screen.getByTestId("today-week-prev")).toBeTruthy();
    expect(screen.getByTestId("today-date-label")).toBeTruthy();
  });

  it("T-06: the pager snaps exactly one week per swipe (snap interval = page width)", () => {
    renderStrip();
    layOutStrip(320);
    const strip = screen.getByTestId("today-week-strip");
    expect(strip.props.snapToInterval).toBe(320);
    expect(strip.props.snapToAlignment).toBe("start");
  });

  it("T-02: the selected day circle carries no shadow/elevation", () => {
    renderStrip();
    const dayText = screen.getByText("۲۰");
    const circle = dayText.parent as unknown as {
      props: { style: unknown };
    };
    const flat = StyleSheet.flatten(circle.props.style as never) as Record<
      string,
      unknown
    >;
    expect(flat.shadowOpacity).toBeUndefined();
    expect(flat.shadowColor).toBeUndefined();
    expect(flat.elevation).toBeUndefined();
  });

  it("T-03: selecting a day animates with the 250ms easeInEaseOut layout animation", () => {
    const configureSpy = jest.spyOn(LayoutAnimation, "configureNext");
    const { onSelectDate } = renderStrip();
    fireEvent.press(screen.getByText("۲۱"));
    expect(onSelectDate).toHaveBeenCalledTimes(1);
    expect(configureSpy).toHaveBeenCalled();
    const config = (configureSpy.mock.calls[0] as unknown[])[0] as {
      duration?: number;
    };
    expect(config?.duration).toBe(250);
    configureSpy.mockRestore();
  });

  it("T-04: 'رفتن به امروز' rides the carousel animated when today is one week away", () => {
    const nextWeek = addDays(new Date(), 7);
    nextWeek.setHours(10, 0, 0, 0);
    const { onGoToToday } = renderStrip({ selectedDate: nextWeek });
    layOutStrip(320);

    fireEvent.press(screen.getByLabelText("رفتن به امروز"));
    // Animated path: today is NOT selected yet — selection lands when the
    // momentum commit arrives at today's week page.
    expect(onGoToToday).not.toHaveBeenCalled();

    act(() => {
      fireEvent(screen.getByTestId("today-week-strip"), "momentumScrollEnd", {
        nativeEvent: {
          contentOffset: { x: 0, y: 0 },
          layoutMeasurement: { width: 320, height: 72 },
        },
      });
    });

    expect(onGoToToday).toHaveBeenCalledTimes(1);
    const strip = screen.getByTestId("today-week-strip");
    expect(((strip.props.data as Date[])[1]).getTime()).toBe(
      startOfWeek(new Date()).getTime(),
    );
  });

  it("T-04: a today several weeks away still returns (direct move fallback)", () => {
    const farWeek = addDays(new Date(), 21);
    farWeek.setHours(10, 0, 0, 0);
    const { onGoToToday } = renderStrip({ selectedDate: farWeek });
    layOutStrip(320);

    fireEvent.press(screen.getByLabelText("رفتن به امروز"));
    expect(onGoToToday).toHaveBeenCalledTimes(1);
  });
});
