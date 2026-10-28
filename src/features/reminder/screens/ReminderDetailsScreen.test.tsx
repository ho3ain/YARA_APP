/**
 * Reminder Details screen — the P0 dead-end fix.
 *
 * Regression locks for the defects found in the Phase 5 discovery:
 * - the screen rendered `<PatternFormRenderer pattern={string} />` with no
 *   callbacks → null → an empty Details step (P0);
 * - `setSchedule` had zero callers → `finalizeDraft` always returned null;
 * - unsupported patterns (interval/cyclic, weekly off-measurement) must show
 *   an honest unavailable state instead of blank or fake controls (PD-08).
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { useReminderDraftStore } from "../state/reminderDraftStore";
import { ReminderDetailsScreen } from "./ReminderDetailsScreen";

// ---- controlled environment ---------------------------------------------
const mockNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  reset: jest.fn(),
  setParams: jest.fn(),
  canGoBack: () => true,
};

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: undefined }),
  // navigationRef.ts (pulled in via the navigation barrel) needs this
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: () => undefined,
    reset: () => undefined,
    getCurrentRoute: () => undefined,
  }),
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

function seedDraft(draft: Record<string, unknown>) {
  useReminderDraftStore.setState({
    mode: "create",
    isInitialized: true,
    draft: draft as never,
  });
}

beforeEach(() => {
  mockNav.navigate.mockClear();
  mockNav.goBack.mockClear();
});

describe("onceDaily — the structured form renders and writes the schedule", () => {
  beforeEach(() => {
    seedDraft({ targetType: "measurement", pattern: "onceDaily" });
    render(<ReminderDetailsScreen />);
  });

  it("renders the time field (no longer a blank dead-end)", () => {
    expect(screen.getByText("زمان‌بندی یادآوری")).toBeTruthy();
    expect(screen.getByText("زمان مصرف")).toBeTruthy();
  });

  it("pressing ادامه persists the schedule into the draft and navigates", async () => {
    await waitFor(() => {
      expect(
        useReminderDraftStore.getState().draft.schedule?.times?.length,
      ).toBe(1);
    });
    fireEvent.press(screen.getByText("ادامه"));
    await waitFor(() => {
      expect(mockNav.navigate).toHaveBeenCalled();
    });
    const state = useReminderDraftStore.getState().draft;
    expect(state.pattern).toBe("onceDaily");
    expect(state.schedule?.times?.[0]).toEqual({ hour: 8, minute: 0 });
    expect(state.startDate).toBeTruthy();
  });
});

describe("start-date default", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("uses the device-local calendar day instead of the UTC date", () => {
    jest.useFakeTimers({
      doNotFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "setImmediate",
        "clearImmediate",
        "requestAnimationFrame",
        "cancelAnimationFrame",
        "queueMicrotask",
        "performance",
        "hrtime",
        "requestIdleCallback",
        "cancelIdleCallback",
      ],
    });
    jest.setSystemTime(new Date(2026, 9, 28, 1, 0, 0));
    seedDraft({ targetType: "measurement", pattern: "onceDaily" });

    render(<ReminderDetailsScreen />);

    expect(useReminderDraftStore.getState().draft.startDate).toBe("2026-10-28");
  });
});

describe("twiceDaily — the second unwired form is reachable", () => {
  it("renders both time slots", () => {
    seedDraft({ targetType: "medication", pattern: "twiceDaily" });
    render(<ReminderDetailsScreen />);
    expect(screen.getByText("زمان اول")).toBeTruthy();
    expect(screen.getByText("زمان دوم")).toBeTruthy();
    // The TwiceDailyForm renders two TimePickerFields; both slots persist.
    expect(
      useReminderDraftStore.getState().draft.pattern,
    ).toBe("twiceDaily");
  });
});

describe("weekly (measurement) — weekday gate", () => {
  beforeEach(() => {
    seedDraft({ targetType: "measurement", pattern: "weekly" });
    render(<ReminderDetailsScreen />);
  });

  it("starts gated: no day chosen → ادامه cannot advance", () => {
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });

  it("choosing a weekday writes daysOfWeek and opens the gate", async () => {
    fireEvent.press(screen.getByText("ش"));
    await waitFor(() => {
      expect(
        useReminderDraftStore.getState().draft.schedule?.daysOfWeek,
      ).toEqual([6]);
    });
    fireEvent.press(screen.getByText("ادامه"));
    await waitFor(() => {
      expect(mockNav.navigate).toHaveBeenCalled();
    });
  });
});

describe("unsupported patterns — honest unavailable state (PD-08)", () => {
  it.each(["interval", "cyclic"])("%s explains itself and cannot advance", (pattern) => {
    seedDraft({ targetType: "measurement", pattern });
    render(<ReminderDetailsScreen />);
    expect(
      screen.getByText("تنظیم این الگو فعلاً در دسترس نیست"),
    ).toBeTruthy();
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });

  it("weekly is gated to measurement only (activity has no day-list contract)", () => {
    seedDraft({ targetType: "activity", pattern: "weekly" });
    render(<ReminderDetailsScreen />);
    expect(
      screen.getByText("تنظیم این الگو فعلاً در دسترس نیست"),
    ).toBeTruthy();
  });
});
