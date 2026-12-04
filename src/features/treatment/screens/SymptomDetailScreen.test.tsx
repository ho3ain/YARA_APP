import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SymptomDetailScreen } from "./SymptomDetailScreen";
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
      itemId: "sym-test-1",
    },
  }),
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

describe("SymptomDetailScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useTreatmentPlanStore.setState({
      plans: [
        {
          id: "sym-test-1",
          sectionId: "mood",
          title: "سردرد و میگرن",
          scheduleLabel: "روزانه، ۰۹:۰۰",
          createdAt: "2026-11-01T08:00:00.000Z",
        },
      ],
      hydrated: true,
    });
  });

  it("renders header and information boxes for symptoms plan", () => {
    render(<SymptomDetailScreen />);

    expect(screen.getByText("علائم و حال روحی")).toBeTruthy();
    expect(screen.getByText("سردرد و میگرن")).toBeTruthy();
    expect(screen.getByText("زمان‌بندی و یادآور")).toBeTruthy();
    expect(screen.getByText("روزانه، ۰۹:۰۰")).toBeTruthy();
  });

  it("navigates to schedule pattern screen on clicking edit button", () => {
    render(<SymptomDetailScreen />);

    fireEvent.press(screen.getByLabelText("ویرایش زمان‌بندی"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Reminder.Pattern", {
      targetType: "symptom",
      symptomDetails: {
        customName: "سردرد و میگرن",
        displayName: "سردرد و میگرن",
        metricType: "completion",
      },
      recipientId: "me",
      recipientName: "من",
    });
  });

  it("toggles pause reminder button state", () => {
    render(<SymptomDetailScreen />);

    expect(screen.getByText("توقف موقت یادآور")).toBeTruthy();
    fireEvent.press(screen.getByText("توقف موقت یادآور"));
    expect(screen.getByText("فعال‌سازی مجدد یادآور")).toBeTruthy();
  });
});
