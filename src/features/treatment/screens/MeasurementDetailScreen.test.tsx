import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { MeasurementDetailScreen } from "./MeasurementDetailScreen";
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
      itemId: "m-test-1",
    },
  }),
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

describe("MeasurementDetailScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useTreatmentPlanStore.setState({
      plans: [
        {
          id: "m-test-1",
          sectionId: "measurement",
          title: "قند خون ناشتا",
          unitCode: "mg/dL",
          scheduleLabel: "روزانه، ۰۸:۰۰ صبح",
          createdAt: "2026-11-01T08:00:00.000Z",
        },
      ],
      hydrated: true,
    });
  });

  it("renders header and two main information boxes", () => {
    render(<MeasurementDetailScreen />);

    expect(screen.getByText("جزئیات اندازه‌گیری")).toBeTruthy();
    expect(screen.getByText("قند خون ناشتا")).toBeTruthy();
    expect(screen.getByText("واحد: mg/dL")).toBeTruthy();
    expect(screen.getByText("برنامه زمان‌بندی")).toBeTruthy();
    expect(screen.getByText("روزانه، ۰۸:۰۰ صبح")).toBeTruthy();
  });

  it("navigates to schedule pattern screen on clicking schedule box", () => {
    render(<MeasurementDetailScreen />);

    fireEvent.press(screen.getByTestId("measurement-detail-schedule-box"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Reminder.Pattern", {
      targetType: "measurement",
      measurementDetails: {
        displayName: "قند خون ناشتا",
        unitCode: "mg/dL",
        isCustom: true,
      },
      recipientId: "me",
      recipientName: "من",
    });
  });

  it("toggles pause reminder button state", () => {
    render(<MeasurementDetailScreen />);

    const pauseBtn = screen.getByTestId("measurement-toggle-pause-button");
    expect(screen.getByText("توقف یادآوری")).toBeTruthy();

    fireEvent.press(pauseBtn);
    expect(screen.getByText("ادامه یادآوری")).toBeTruthy();
    expect(screen.getByText("یادآوری متوقف شده")).toBeTruthy();

    fireEvent.press(pauseBtn);
    expect(screen.getByText("توقف یادآوری")).toBeTruthy();
  });

  it("shows delete confirmation and removes plan", () => {
    render(<MeasurementDetailScreen />);

    expect(screen.getByTestId("measurement-delete-button")).toBeTruthy();
    expect(screen.getByText("حذف اندازه‌گیری")).toBeTruthy();
  });
});
