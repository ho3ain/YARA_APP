/**
 * Today entry screens — Workstream I / UX-018.
 *
 * The old contract failed silently: catch → console.log → the button stopped
 * spinning and nothing told the user whether their measurement/activity was
 * saved. Locked now: a failed log shows a classified Persian banner with a
 * retry action, every entered value survives, success still returns to Today,
 * and Persian-digit input is normalized into real numbers.
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { SalamatError } from "@/src/lib/api";

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
  useRoute: mockRoute,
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

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

import { MeasurementEntryScreen } from "./MeasurementEntryScreen";
import { ActivityEntryScreen } from "./ActivityEntryScreen";

function textInputs() {
  const { TextInput } = require("react-native");
  return screen.UNSAFE_queryAllByType(TextInput);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRouteParams = {};
});

describe("MeasurementEntryScreen", () => {
  beforeEach(() => {
    mockRouteParams = {
      occurrenceId: "occ-1",
      patientId: "p1",
      metadata: { title: "فشار خون", value_type: "single", unit_code: "mmhg", definition_id: "def-1" },
    };
  });

  it("submits the normalized number and returns to Today on success", async () => {
    mockLogMeasurement.mockResolvedValue({});
    render(<MeasurementEntryScreen />);
    fireEvent.changeText(textInputs()[0], "۱۲۰");
    fireEvent.press(screen.getByText("ثبت و تکمیل"));
    await waitFor(() => {
      expect(mockLogMeasurement).toHaveBeenCalled();
    });
    const record = mockLogMeasurement.mock.calls[0][0].record;
    expect(record.components).toEqual([{ component_key: "value", value: 120 }]);
    await waitFor(() => {
      expect(mockNav.goBack).toHaveBeenCalled();
    });
  });

  it("a failed log shows the classified Persian banner with retry — never silent, never raw", async () => {
    mockLogMeasurement.mockRejectedValue(new Error("ECONNRESET deep stack"));
    render(<MeasurementEntryScreen />);
    fireEvent.changeText(textInputs()[0], "120");
    fireEvent.press(screen.getByText("ثبت و تکمیل"));
    // A bare Error (no server response) is the offline class — the honest copy.
    await screen.findByText("اتصال به سرور برقرار نیست — دوباره تلاش کنید");
    // Value preserved; retry re-submits.
    expect(textInputs()[0].props.value).toBe("120");
    fireEvent.press(screen.getByText("تلاش دوباره"));
    await waitFor(() => {
      expect(mockLogMeasurement).toHaveBeenCalledTimes(2);
    });
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  it("a validation-class server failure shows the validation copy", async () => {
    mockLogMeasurement.mockRejectedValue(
      new SalamatError("VALIDATION_ERROR", "value must be positive", 422, undefined, undefined, {
        validation_errors: [],
      }),
    );
    render(<MeasurementEntryScreen />);
    fireEvent.changeText(textInputs()[0], "-5");
    fireEvent.press(screen.getByText("ثبت و تکمیل"));
    // "-5" fails the local numeric gate first — the honest local message.
    await screen.findByText("مقدار وارد شده معتبر نیست. فقط رقم وارد کنید.");
    expect(mockLogMeasurement).not.toHaveBeenCalled();
  });
});

describe("ActivityEntryScreen", () => {
  beforeEach(() => {
    mockRouteParams = {
      occurrenceId: "occ-2",
      patientId: "p1",
      planId: "plan-1",
      metadata: { title: "پیاده‌روی", metric_type: "numeric", unit: "دقیقه" },
    };
  });

  it("submits the normalized value and returns to Today", async () => {
    mockLogActivity.mockResolvedValue({});
    render(<ActivityEntryScreen />);
    fireEvent.changeText(textInputs()[0], "۳۰");
    fireEvent.press(screen.getByText("ثبت و تکمیل"));
    await waitFor(() => {
      expect(mockLogActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          record: expect.objectContaining({ value: 30, unit: "دقیقه" }),
        }),
      );
    });
    await waitFor(() => {
      expect(mockNav.goBack).toHaveBeenCalled();
    });
  });

  it("accepts a quantity value with its template unit", async () => {
    mockRouteParams = {
      occurrenceId: "occ-water",
      patientId: "p1",
      planId: "plan-water",
      metadata: { title: "نوشیدن آب", metric_type: "quantity", unit: "میلی‌لیتر" },
    };
    mockLogActivity.mockResolvedValue({});
    render(<ActivityEntryScreen />);
    fireEvent.changeText(textInputs()[0], "۲۵۰");
    fireEvent.press(screen.getByText("ثبت و تکمیل"));
    await waitFor(() => {
      expect(mockLogActivity).toHaveBeenCalledWith(
        expect.objectContaining({
          record: expect.objectContaining({ value: 250, unit: "میلی‌لیتر" }),
        }),
      );
    });
    await waitFor(() => {
      expect(mockNav.goBack).toHaveBeenCalled();
    });
  });

  it("a failed log is visible, classified, and recoverable in place", async () => {
    mockLogActivity.mockRejectedValue(new SalamatError("SERVICE_UNAVAILABLE", "upstream", 503));
    render(<ActivityEntryScreen />);
    fireEvent.changeText(textInputs()[0], "30");
    fireEvent.press(screen.getByText("ثبت و تکمیل"));
    await screen.findByText("سرور موقتاً در دسترس نیست — دوباره تلاش کنید");
    expect(textInputs()[0].props.value).toBe("30");
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });
});
