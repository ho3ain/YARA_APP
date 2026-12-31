import React from "react";
import { render, screen } from "@testing-library/react-native";
import { lightTheme as mockTheme } from "@/src/theme/light";
import {
  DailyHealthOverviewCard,
  getMotivationalMessage,
} from "./DailyHealthOverviewCard";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

describe("DailyHealthOverviewCard", () => {
  const defaultProps = {
    totalTasks: 6,
    completedTasks: 4,
    remainingTasks: 2,
    progressPercent: 67,
    streakState: { state: "ready", value: 5 } as const,
    isToday: true,
    isPast: false,
    isFuture: false,
    selectedDate: new Date(),
    isLoading: false,
  };

  it("renders daily progress and streak correctly for today", () => {
    render(<DailyHealthOverviewCard {...defaultProps} />);

    expect(screen.getByText("وضعیت سلامت امروز")).toBeTruthy();
    expect(screen.getByText("۴ از ۶ مورد انجام شده")).toBeTruthy();
    expect(screen.getByText("۶۷٪")).toBeTruthy();
    expect(screen.getByText("۵ روز پیوستگی")).toBeTruthy();
    expect(screen.getByText("۲ کار باقی‌مانده برای امروز")).toBeTruthy();
    expect(
      screen.getByText("عالی پیش می‌روید؛ چند قدم دیگر باقی مانده است."),
    ).toBeTruthy();
  });

  it("ف۱۲: past and future day overviews do not claim the tasks are for today", () => {
    const { rerender } = render(
      <DailyHealthOverviewCard {...defaultProps} isToday={false} isPast={true} isFuture={false} />,
    );
    expect(screen.getByText("۲ کار تکمیل‌نشده در این روز")).toBeTruthy();
    expect(screen.queryByText("۲ کار باقی‌مانده برای امروز")).toBeNull();
    rerender(
      <DailyHealthOverviewCard {...defaultProps} isToday={false} isPast={false} isFuture={true} />,
    );
    expect(screen.getByText("۲ کار برنامه‌ریزی‌شده")).toBeTruthy();
  });

  it("م۳: explains that the flame tracks reminders while progress counts all plans", () => {
    render(<DailyHealthOverviewCard {...defaultProps} />);
    expect(screen.getByTestId("today-streak-definition-note")).toBeTruthy();
    expect(screen.getByText(/همهٔ برنامه‌های سلامت را شامل می‌شود/)).toBeTruthy();
  });

  it("handles loading state cleanly with skeleton placeholder", () => {
    render(<DailyHealthOverviewCard {...defaultProps} isLoading={true} />);

    expect(
      screen.getByTestId("daily-health-overview-card-loading"),
    ).toBeTruthy();
    expect(screen.queryByText("وضعیت سلامت امروز")).toBeNull();
  });

  it("handles empty tasks state (0 of 0) gracefully without claiming 100%", () => {
    render(
      <DailyHealthOverviewCard
        {...defaultProps}
        totalTasks={0}
        completedTasks={0}
        remainingTasks={0}
        progressPercent={0}
      />,
    );

    expect(screen.getByText("هیچ برنامه فعالی وجود ندارد")).toBeTruthy();
    expect(
      screen.getByText("هر روز فرصتی تازه برای مراقبت از خودتان است."),
    ).toBeTruthy();
  });

  it("handles 100% completion with celebratory completion message", () => {
    render(
      <DailyHealthOverviewCard
        {...defaultProps}
        totalTasks={3}
        completedTasks={3}
        remainingTasks={0}
        progressPercent={100}
      />,
    );

    expect(screen.getByText("۳ از ۳ مورد انجام شده")).toBeTruthy();
    expect(screen.getByText("۱۰۰٪")).toBeTruthy();
    expect(
      screen.getByText("امروز برنامه خود را کامل کردید. خسته نباشید!"),
    ).toBeTruthy();
  });

  it("handles zero streak with positive welcoming copy", () => {
    render(
      <DailyHealthOverviewCard
        {...defaultProps}
        streakState={{ state: "ready", value: 0 }}
      />,
    );

    expect(screen.getByText("شروع پیوستگی")).toBeTruthy();
  });

  it("handles past date context", () => {
    render(
      <DailyHealthOverviewCard
        {...defaultProps}
        isToday={false}
        isPast={true}
        isFuture={false}
      />,
    );

    expect(screen.getByText("عملکرد روز گذشته")).toBeTruthy();
  });

  it("handles future date context", () => {
    render(
      <DailyHealthOverviewCard
        {...defaultProps}
        isToday={false}
        isPast={false}
        isFuture={true}
      />,
    );

    expect(screen.getByText("برنامه روز پیش‌رو")).toBeTruthy();
    expect(
      screen.getByText(
        "برنامه روزهای آینده برای آمادگی بهتر شما نمایش داده شده است.",
      ),
    ).toBeTruthy();
  });

  describe("getMotivationalMessage helper", () => {
    it("returns start message when 0 completed today", () => {
      const msg = getMotivationalMessage({
        totalTasks: 4,
        completedTasks: 0,
        progressPercent: 0,
        isToday: true,
        isPast: false,
        isFuture: false,
      });
      expect(msg.text).toBe("روز خود را با مراقبت از سلامت آغاز کنید.");
    });

    it("returns partial progress message when < 50%", () => {
      const msg = getMotivationalMessage({
        totalTasks: 4,
        completedTasks: 1,
        progressPercent: 25,
        isToday: true,
        isPast: false,
        isFuture: false,
      });
      expect(msg.text).toBe("شروع خوبی برای امروز داشتید.");
    });
  });
});
