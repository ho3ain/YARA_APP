import React from "react";
import { Share, StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { DailyHealthOverviewModal } from "./DailyHealthOverviewModal";
import type { DailyHealthOverviewCardProps } from "./DailyHealthOverviewCard";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

const cardProps: DailyHealthOverviewCardProps = {
  totalTasks: 4,
  completedTasks: 1,
  remainingTasks: 3,
  progressPercent: 25,
  streakState: { state: "ready", value: 3 },
  isToday: true,
  isPast: false,
  isFuture: false,
  selectedDate: new Date(2026, 0, 10),
};

describe("DailyHealthOverviewModal (FEAT-002 T-11)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("shows the resolved day-status copy and the day report card", () => {
    render(
      <DailyHealthOverviewModal
        visible
        onClose={jest.fn()}
        dayStatus="missed"
        {...cardProps}
      />,
    );
    expect(screen.getByTestId("today-day-status-copy").props.children).toBe(
      "برخی موارد از دست رفته‌اند. در صورت نیاز با پزشک خود مشورت کنید.",
    );
    expect(screen.getByTestId("daily-health-overview-card")).toBeTruthy();
  });

  it("derives the status copy from totals when no dayStatus is supplied", () => {
    render(
      <DailyHealthOverviewModal
        visible
        onClose={jest.fn()}
        {...cardProps}
        totalTasks={2}
        completedTasks={2}
        remainingTasks={0}
      />,
    );
    expect(screen.getByTestId("today-day-status-copy").props.children).toBe(
      "همه داروهای امروز مصرف شد.",
    );
  });

  it("share button is icon-only and shares the status + counts", () => {
    const shareSpy = jest
      .spyOn(Share, "share")
      .mockImplementation(() =>
        Promise.resolve({ action: "sharedAction" as const }),
      );
    render(
      <DailyHealthOverviewModal
        visible
        onClose={jest.fn()}
        dayStatus="partial"
        {...cardProps}
      />,
    );
    fireEvent.press(screen.getByTestId("today-day-status-share"));
    expect(shareSpy).toHaveBeenCalledTimes(1);
    const message = (
      (shareSpy.mock.calls[0] as unknown[])[0] as { message: string }
    ).message;
    expect(message).toContain("بخشی از داروهای امروز باقی مانده است.");
    expect(message).toContain("۱ از ۴");
  });

  it("owner direction: no title and no × close icon; adherence note keeps bottom clearance", () => {
    render(
      <DailyHealthOverviewModal visible onClose={jest.fn()} {...cardProps} />,
    );
    expect(screen.queryByText("خلاصه وضعیت سلامت")).toBeNull();
    expect(screen.queryByLabelText("بستن")).toBeNull();
    const flat = StyleSheet.flatten(
      screen.getByTestId("today-streak-definition-note").props.style as never,
    ) as unknown as Record<string, unknown>;
    // spacing.xxl = 24 below the adherence note, inside the modal's own
    // enlarged bottom padding — clear of Android navigation buttons.
    expect(flat.marginBottom).toBe(24);
  });
});
