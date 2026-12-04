/**
 * Today entry screens tests — Measurement and Activity occurrences.
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { SalamatError } from "@/src/lib/api";

import { MeasurementEntryScreen } from "./MeasurementEntryScreen";
import { ActivityEntryScreen } from "./ActivityEntryScreen";

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: () => mockRoute(),
}));

let mockRouteParams: Record<string, unknown> = {};
function mockRoute() {
  return { params: mockRouteParams };
}

const mockLogMeasurement = jest.fn();
jest.mock("@/src/features/treatment/hooks/useMeasurements", () => ({
  useLogMeasurement: () => ({ mutateAsync: mockLogMeasurement, isPending: false }),
}));

const mockLogActivity = jest.fn();
jest.mock("@/src/features/treatment/hooks/useActivities", () => ({
  useLogActivity: () => ({ mutateAsync: mockLogActivity, isPending: false }),
}));

const mockSkipOccurrence = jest.fn();
const mockSnoozeOccurrence = jest.fn();
const mockUndoOccurrence = jest.fn();
jest.mock("@/src/features/today/hooks/useReminders", () => ({
  useTodayReminders: () => ({ data: [] }),
  useSkipOccurrence: () => ({ mutateAsync: mockSkipOccurrence, isPending: false }),
  useSnoozeOccurrence: () => ({ mutateAsync: mockSnoozeOccurrence, isPending: false }),
  useUndoOccurrence: () => ({ mutateAsync: mockUndoOccurrence, isPending: false }),
}));

jest.mock("@/src/features/reminder/components/time-picker/ReminderTimePickerModal", () => ({
  ReminderTimePickerModal: () => null,
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockRouteParams = {};
});

describe("MeasurementEntryScreen", () => {
  it("renders compound blood pressure picker with 3 columns (sys, dia, pulse) and submits on Confirm", async () => {
    mockRouteParams = {
      occurrenceId: "occ-bp-1",
      patientId: "p1",
      metadata: { title: "Blood pressure", value_type: "compound", unit_code: "mmHg", definition_id: "def-bp" },
    };
    mockLogMeasurement.mockResolvedValue({});
    render(<MeasurementEntryScreen />);

    expect(screen.getByText("Blood pressure")).toBeTruthy();
    expect(screen.getByText("سیستولیک (sys)")).toBeTruthy();
    expect(screen.getByText("دیاستولیک (dia)")).toBeTruthy();
    expect(screen.getByText("ضربان (pulse)")).toBeTruthy();
    expect(screen.getAllByText("120").length).toBeGreaterThan(0);
    expect(screen.getAllByText("70").length).toBeGreaterThan(0);
    expect(screen.getAllByText("65").length).toBeGreaterThan(0);

    fireEvent.press(screen.getByText("تأیید و ثبت"));
    await waitFor(() => {
      expect(mockLogMeasurement).toHaveBeenCalledWith(
        expect.objectContaining({
          occurrenceId: "occ-bp-1",
          patientId: "p1",
          record: expect.objectContaining({
            components: [
              { component_key: "systolic", value: 120 },
              { component_key: "diastolic", value: 70 },
              { component_key: "pulse", value: 65 },
            ],
          }),
        }),
      );
    });
    await waitFor(() => {
      expect(mockNav.goBack).toHaveBeenCalled();
    });
  });

  it("renders single integer value picker (e.g. 100 cal) and increments value", async () => {
    mockRouteParams = {
      occurrenceId: "occ-cal-1",
      patientId: "p1",
      metadata: { title: "کنت", value_type: "single", unit_code: "cal", definition_id: "def-cal" },
    };
    mockLogMeasurement.mockResolvedValue({});
    render(<MeasurementEntryScreen />);

    expect(screen.getByText("کنت")).toBeTruthy();
    expect(screen.getByText("100")).toBeTruthy();
    expect(screen.getByText("cal")).toBeTruthy();

    // Tap +1 (101) to increment
    fireEvent.press(screen.getByText("101"));
    expect(screen.getByText("101")).toBeTruthy();

    fireEvent.press(screen.getByText("تأیید و ثبت"));
    await waitFor(() => {
      expect(mockLogMeasurement).toHaveBeenCalledWith(
        expect.objectContaining({
          record: expect.objectContaining({
            components: [{ component_key: "value", value: 101 }],
          }),
        }),
      );
    });
    await waitFor(() => {
      expect(mockNav.goBack).toHaveBeenCalled();
    });
  });

  it("renders decimal picker (e.g. 80.00 %) and submits combined float value", async () => {
    mockRouteParams = {
      occurrenceId: "occ-dec-1",
      patientId: "p1",
      metadata: { title: "رتت", value_type: "decimal", unit_code: "%", definition_id: "def-dec" },
    };
    mockLogMeasurement.mockResolvedValue({});
    render(<MeasurementEntryScreen />);

    expect(screen.getByText("رتت")).toBeTruthy();
    expect(screen.getByText("80")).toBeTruthy();
    expect(screen.getByText(".")).toBeTruthy();
    expect(screen.getByText("00")).toBeTruthy();
    expect(screen.getByText("%")).toBeTruthy();

    fireEvent.press(screen.getByText("تأیید و ثبت"));
    await waitFor(() => {
      expect(mockLogMeasurement).toHaveBeenCalledWith(
        expect.objectContaining({
          record: expect.objectContaining({
            components: [{ component_key: "value", value: 80 }],
          }),
        }),
      );
    });
  });

  it("shows error banner when logging fails and retries on action click", async () => {
    mockRouteParams = {
      occurrenceId: "occ-err-1",
      patientId: "p1",
      metadata: { title: "تست", value_type: "single", unit_code: "cal", definition_id: "def-1" },
    };
    mockLogMeasurement.mockRejectedValue(new Error("ECONNRESET"));
    render(<MeasurementEntryScreen />);

    fireEvent.press(screen.getByText("تأیید و ثبت"));
    await screen.findByText("اتصال به سرور برقرار نیست — دوباره تلاش کنید");

    fireEvent.press(screen.getByText("تلاش دوباره"));
    await waitFor(() => {
      expect(mockLogMeasurement).toHaveBeenCalledTimes(2);
    });
  });
});

describe("ActivityEntryScreen", () => {
  it("submits numeric activity and returns to Today", async () => {
    mockRouteParams = {
      occurrenceId: "occ-act-1",
      patientId: "p1",
      planId: "plan-1",
      metadata: { title: "پیاده‌روی", metric_type: "numeric", unit: "دقیقه" },
    };
    mockLogActivity.mockResolvedValue({});
    render(<ActivityEntryScreen />);

    expect(screen.getByText("پیاده‌روی")).toBeTruthy();
    expect(screen.getByText("تأیید و ثبت")).toBeTruthy();

    fireEvent.press(screen.getByText("تأیید و ثبت"));
    await waitFor(() => {
      expect(mockLogActivity).toHaveBeenCalled();
      expect(mockNav.goBack).toHaveBeenCalled();
    });
  });
});
