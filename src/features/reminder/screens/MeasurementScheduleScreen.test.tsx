import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import { lightTheme } from "@/src/theme/light";
import { validateReminderDraft } from "../engine/reminderValidation";
import { useReminderDraftStore } from "../state/reminderDraftStore";
import { MeasurementScheduleScreen } from "./MeasurementScheduleScreen";
const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
const mockNext = jest.fn();
beforeEach(() => {
  mockNext.mockClear();
  useReminderDraftStore.getState().startDraft("measurement");
  useReminderDraftStore.getState().setMeasurementDetails({ definitionId: "def", displayName: "وزن", valueType: "single", unitCode: "kg", allowedUnitCodes: ["kg", "lb"] });
  useReminderDraftStore.getState().setRecipient({ id: "me", name: "من" });
});
it("writes the visible default time and has the shared footer progress", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  expect(screen.getByLabelText("پیشرفت ثبت یادآور")).toBeTruthy();
  expect(screen.getByLabelText("نوبت ۱: ۰۸:۰۰")).toBeTruthy();
  expect(screen.queryByLabelText("حذف نوبت ۱")).toBeNull();
  fireEvent.press(screen.getByText("ادامه"));
  const draft = useReminderDraftStore.getState().draft;
  expect(draft.pattern).toBe("daily");
  expect(draft.schedule?.times).toEqual([{ hour: 8, minute: 0 }]);
  expect(validateReminderDraft(draft).valid).toBe(true);
  expect(mockNext).toHaveBeenCalledTimes(1);
});
it("retains specific weekdays and the requested default days", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("روزهای مشخص هفته؛ غیرفعال"));
  fireEvent.press(screen.getByText("ادامه"));
  expect(useReminderDraftStore.getState().draft.schedule).toEqual({ daysOfWeek: [6, 1, 3], times: [{ hour: 8, minute: 0 }] });
  expect(useReminderDraftStore.getState().draft.pattern).toBe("weekly");
});
it("keeps multiple entry times for every X days", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("افزودن ساعت یادآوری"));
  expect(screen.getByLabelText("نوبت ۲: ۱۰:۰۰")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("هر چند روز یک‌بار؛ غیرفعال"));
  fireEvent.press(screen.getByText("ادامه"));
  expect(useReminderDraftStore.getState().draft.schedule).toEqual({ everyXDays: 3, times: [{ hour: 8, minute: 0 }, { hour: 10, minute: 0 }] });
});
it("removes entries only while more than one remains", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("افزودن ساعت یادآوری"));
  fireEvent.press(screen.getByLabelText("حذف نوبت ۱"));
  expect(screen.getByLabelText("نوبت ۱: ۱۰:۰۰")).toBeTruthy();
  expect(screen.queryByLabelText("حذف نوبت ۱")).toBeNull();
});
it("on demand makes no timed reminder", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("در صورت نیاز؛ غیرفعال"));
  expect(screen.queryByLabelText("افزودن ساعت یادآوری")).toBeNull();
  fireEvent.press(screen.getByText("ادامه"));
  expect(useReminderDraftStore.getState().draft).toMatchObject({ pattern: "none", schedule: {} });
  expect(validateReminderDraft(useReminderDraftStore.getState().draft).valid).toBe(true);
});

it("offers the real allowed units and submits the selected code", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("واحد اندازه‌گیری: kg"));
  fireEvent.press(screen.getByLabelText("lb"));
  fireEvent.press(screen.getByText("ادامه"));
  expect(useReminderDraftStore.getState().draft.measurementDetails?.unitCode).toBe("lb");
});
it("keeps a single allowed unit read-only", () => {
  useReminderDraftStore.getState().setMeasurementDetails({ definitionId: "bp", displayName: "فشار خون", valueType: "compound", unitCode: "mmHg", allowedUnitCodes: ["mmHg"] });
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  expect(screen.getByLabelText("واحد اندازه‌گیری: mmHg").props.accessibilityState.disabled).toBe(true);
});
it("limits entry times to 24 without deleting the last entry", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  for (let index = 1; index < 24; index++) fireEvent.press(screen.getByLabelText("افزودن ساعت یادآوری"));
  expect(screen.getByLabelText("نوبت ۱۳: ۰۹:۰۰")).toBeTruthy();
  expect(screen.getByLabelText("افزودن ساعت یادآوری").props.accessibilityState.disabled).toBe(true);
  fireEvent.press(screen.getByText("ادامه"));
  expect(useReminderDraftStore.getState().draft.schedule?.times).toHaveLength(24);
});
it("asks before clearing an existing target when the unit changes", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  useReminderDraftStore.getState().setMeasurementDetails({ definitionId: "def", displayName: "وزن", valueType: "single", unitCode: "kg", allowedUnitCodes: ["kg", "lb"], targetConfig: { value: "70" } });
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("واحد اندازه‌گیری: kg"));
  fireEvent.press(screen.getByLabelText("lb"));
  expect(alert).toHaveBeenCalledTimes(1);
  expect(useReminderDraftStore.getState().draft.measurementDetails?.targetConfig).toEqual({ value: "70" });
  const confirm = (alert.mock.calls[0][2] as AlertButton[] | undefined)?.find((item: AlertButton) => item.text === "تغییر واحد و پاک کردن هدف");
  expect(confirm).toBeTruthy();
  act(() => confirm?.onPress?.());
  fireEvent.press(screen.getByText("ادامه"));
  expect(useReminderDraftStore.getState().draft.measurementDetails).toMatchObject({ unitCode: "lb", targetConfig: undefined });
  alert.mockRestore();
});
