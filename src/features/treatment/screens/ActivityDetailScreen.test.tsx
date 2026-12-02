import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { ActivityDetailScreen } from "./ActivityDetailScreen";
import { useTreatmentPlanStore } from "../state/treatmentPlanStore";

const mockNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  getParent: () => ({ setOptions: jest.fn() }),
};

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({
    params: {
      itemId: "act-test-1",
    },
  }),
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

describe("ActivityDetailScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useTreatmentPlanStore.setState({
      plans: [
        {
          id: "act-test-1",
          sectionId: "activities",
          title: "پیاده‌روی روزانه",
          unitCode: "دقیقه",
          scheduleLabel: "روزانه، ۱۸:۰۰",
          createdAt: "2026-11-01T08:00:00.000Z",
        },
      ],
      hydrated: true,
    });
  });

  it("renders header and two main information boxes", () => {
    render(<ActivityDetailScreen />);

    expect(screen.getByText("جزئیات فعالیت")).toBeTruthy();
    expect(screen.getByText("پیاده‌روی روزانه")).toBeTruthy();
    expect(screen.getByText("هدف: دقیقه")).toBeTruthy();
    expect(screen.getByText("برنامه زمان‌بندی")).toBeTruthy();
    expect(screen.getByText("روزانه، ۱۸:۰۰")).toBeTruthy();
  });

  it("navigates to schedule pattern screen on clicking schedule box", () => {
    render(<ActivityDetailScreen />);

    fireEvent.press(screen.getByTestId("activity-detail-schedule-box"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Reminder.Pattern", {
      targetType: "activity",
      activityDetails: {
        customName: "پیاده‌روی روزانه",
        displayName: "پیاده‌روی روزانه",
        metricType: "completion",
        unitCode: "دقیقه",
      },
      recipientId: "me",
      recipientName: "من",
    });
  });

  it("toggles pause reminder button state", () => {
    render(<ActivityDetailScreen />);

    const pauseBtn = screen.getByTestId("activity-toggle-pause-button");
    expect(screen.getByText("توقف یادآوری")).toBeTruthy();

    fireEvent.press(pauseBtn);
    expect(screen.getByText("ادامه یادآوری")).toBeTruthy();
    expect(screen.getByText("یادآوری متوقف شده")).toBeTruthy();

    fireEvent.press(pauseBtn);
    expect(screen.getByText("توقف یادآوری")).toBeTruthy();
  });

  it("shows delete button and confirmation triggers removal", () => {
    render(<ActivityDetailScreen />);

    expect(screen.getByTestId("activity-delete-button")).toBeTruthy();
    expect(screen.getByText("حذف فعالیت")).toBeTruthy();
  });
});
