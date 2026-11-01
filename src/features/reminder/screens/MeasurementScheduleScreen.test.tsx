import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";
import { lightTheme } from "@/src/theme/light";
import { validateReminderDraft } from "../engine/reminderValidation";
import { useReminderDraftStore } from "../state/reminderDraftStore";
import { MeasurementScheduleScreen } from "./MeasurementScheduleScreen";
const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
const mockNext = jest.fn();
const mockPermission = jest.fn();
const mockRequestPermission = jest.fn();
jest.mock("@/src/lib/settings/notificationChannel", () => ({ readNotificationPermission: () => mockPermission() }));
jest.mock("@/src/lib/settings/notificationsRuntime", () => ({ loadNotificationsModule: () => ({ requestPermissionsAsync: mockRequestPermission }) }));
beforeEach(() => {
  mockNext.mockClear();
  mockPermission.mockReset().mockResolvedValue({ readable: true, granted: true, canAsk: true });
  mockRequestPermission.mockReset().mockResolvedValue({ granted: true });
  useReminderDraftStore.getState().startDraft("measurement");
  useReminderDraftStore.getState().setMeasurementDetails({ definitionId: "def", displayName: "وزن", valueType: "single", unitCode: "kg", allowedUnitCodes: ["kg", "lb"] });
  useReminderDraftStore.getState().setRecipient({ id: "me", name: "من" });
});
it("writes the visible default time and has the shared footer progress", async () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  expect(screen.getByLabelText("پیشرفت ثبت یادآور")).toBeTruthy();
  expect(screen.getByLabelText("نوبت ۱: ۰۸:۰۰")).toBeTruthy();
  expect(screen.queryByLabelText("حذف نوبت ۱")).toBeNull();
  fireEvent.press(screen.getByText("ادامه"));
  await waitFor(() => expect(mockNext).toHaveBeenCalledTimes(1));
  const draft = useReminderDraftStore.getState().draft;
  expect(draft.pattern).toBe("daily");
  expect(draft.schedule?.times).toEqual([{ hour: 8, minute: 0 }]);
  expect(validateReminderDraft(draft).valid).toBe(true);
  expect(mockNext).toHaveBeenCalledTimes(1);
});
it("retains specific weekdays and the requested default days", async () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("الگوی تکرار: هر روز"));
  fireEvent.press(screen.getByLabelText("روزهای مشخص هفته؛ غیرفعال"));
  fireEvent.press(screen.getByText("تأیید"));
  fireEvent.press(screen.getByText("ادامه"));
  await waitFor(() => expect(mockNext).toHaveBeenCalled());
  expect(useReminderDraftStore.getState().draft.schedule).toEqual({ daysOfWeek: [6, 1, 3], times: [{ hour: 8, minute: 0 }] });
  expect(useReminderDraftStore.getState().draft.pattern).toBe("weekly");
});
it("keeps multiple entry times for every X days", async () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("افزودن ساعت یادآوری"));
  expect(screen.getByLabelText("نوبت ۲: ۱۰:۰۰")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("الگوی تکرار: هر روز"));
  fireEvent.press(screen.getByLabelText("هر چند روز یک‌بار؛ غیرفعال"));
  fireEvent.press(screen.getByText("تأیید"));
  fireEvent.press(screen.getByText("ادامه"));
  await waitFor(() => expect(mockNext).toHaveBeenCalled());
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
  fireEvent.press(screen.getByLabelText("الگوی تکرار: هر روز"));
  fireEvent.press(screen.getByLabelText("در صورت نیاز؛ غیرفعال"));
  fireEvent.press(screen.getByText("تأیید"));
  expect(screen.queryByLabelText("افزودن ساعت یادآوری")).toBeNull();
  fireEvent.press(screen.getByText("ادامه"));
  expect(useReminderDraftStore.getState().draft).toMatchObject({ pattern: "none", schedule: {} });
  expect(validateReminderDraft(useReminderDraftStore.getState().draft).valid).toBe(true);
});

it("offers the real allowed units and submits the selected code", async () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("واحد اندازه‌گیری: kg"));
  fireEvent.press(screen.getByLabelText("lb"));
  fireEvent.press(screen.getByText("ادامه"));
  await waitFor(() => expect(mockNext).toHaveBeenCalled());
  expect(useReminderDraftStore.getState().draft.measurementDetails?.unitCode).toBe("lb");
});
it("keeps a single allowed unit read-only", () => {
  useReminderDraftStore.getState().setMeasurementDetails({ definitionId: "bp", displayName: "فشار خون", valueType: "compound", unitCode: "mmHg", allowedUnitCodes: ["mmHg"] });
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  expect(screen.getByLabelText("واحد اندازه‌گیری: mmHg").props.accessibilityState.disabled).toBe(true);
});
it("limits entry times to 24 without deleting the last entry", async () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  for (let index = 1; index < 24; index++) fireEvent.press(screen.getByLabelText("افزودن ساعت یادآوری"));
  expect(screen.getByLabelText("نوبت ۱۳: ۰۹:۰۰")).toBeTruthy();
  expect(screen.getByLabelText("افزودن ساعت یادآوری").props.accessibilityState.disabled).toBe(true);
  fireEvent.press(screen.getByText("ادامه"));
  await waitFor(() => expect(mockNext).toHaveBeenCalled());
  expect(useReminderDraftStore.getState().draft.schedule?.times).toHaveLength(24);
});
it("asks before clearing an existing target when the unit changes", async () => {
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
  await waitFor(() => expect(mockNext).toHaveBeenCalled());
  expect(useReminderDraftStore.getState().draft.measurementDetails).toMatchObject({ unitCode: "lb", targetConfig: undefined });
  alert.mockRestore();
});
it("uses a separate frequency screen and cancelling keeps the previous schedule and entries", () => {
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("افزودن ساعت یادآوری"));
  fireEvent.press(screen.getByLabelText("الگوی تکرار: هر روز"));
  expect(screen.getByText("انتخاب الگوی تکرار")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("در صورت نیاز؛ غیرفعال"));
  fireEvent.press(screen.getAllByLabelText("بازگشت").at(-1)!);
  expect(screen.getByLabelText("الگوی تکرار: هر روز")).toBeTruthy();
  expect(screen.getByLabelText("نوبت ۲: ۱۰:۰۰")).toBeTruthy();
});
it("blocks timed reminders without notification permission until the OS grant is confirmed", async () => {
  mockPermission.mockResolvedValue({ readable: true, granted: false, canAsk: true });
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByText("ادامه"));
  expect(await screen.findByText("اجازهٔ اعلان‌ها را فعال کنید")).toBeTruthy();
  expect(mockNext).not.toHaveBeenCalled();
  mockPermission.mockResolvedValue({ readable: true, granted: true, canAsk: true });
  fireEvent.press(screen.getByText("فعال‌سازی اعلان‌ها"));
  await waitFor(() => expect(mockRequestPermission).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.getAllByText("ادامه")).toHaveLength(2));
  // The dialog continues only after checking the actual OS status again.
  fireEvent.press(screen.getAllByText("ادامه").at(-1)!);
  await waitFor(() => expect(mockNext).toHaveBeenCalledTimes(1));
});
it("does not misreport an unreadable permission as granted", async () => {
  mockPermission.mockResolvedValue({ readable: false, granted: false, canAsk: false });
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByText("ادامه"));
  expect(await screen.findByText(/بررسی مجوز در این نسخه/)).toBeTruthy();
  expect(mockNext).not.toHaveBeenCalled();
});
it("does not require notification permission for an on-demand plan", () => {
  mockPermission.mockResolvedValue({ readable: true, granted: false, canAsk: false });
  render(<MeasurementScheduleScreen onBack={jest.fn()} onContinue={mockNext} />);
  fireEvent.press(screen.getByLabelText("الگوی تکرار: هر روز"));
  fireEvent.press(screen.getByLabelText("در صورت نیاز؛ غیرفعال"));
  fireEvent.press(screen.getByText("تأیید"));
  fireEvent.press(screen.getByText("ادامه"));
  expect(mockNext).toHaveBeenCalledTimes(1);
  expect(mockPermission).not.toHaveBeenCalled();
});

it.each(["activity", "mood"] as const)("uses the same 24-time schedule for %s", async (type) => {
  useReminderDraftStore.getState().startDraft(type);
  if (type === "activity") useReminderDraftStore.getState().setActivityDetails({ templateId: "activity", displayName: "پیاده‌روی", metricType: "completion", unitCode: null });
  useReminderDraftStore.getState().setRecipient({ id: "me", name: "من" });
  render(<MeasurementScheduleScreen targetType={type} onBack={jest.fn()} onContinue={mockNext} />);
  expect(screen.queryByText("واحد اندازه‌گیری")).toBeNull();
  for (let index = 1; index < 24; index++) fireEvent.press(screen.getByLabelText("افزودن ساعت یادآوری"));
  expect(screen.getByLabelText("افزودن ساعت یادآوری").props.accessibilityState.disabled).toBe(true);
  fireEvent.press(screen.getByLabelText("الگوی تکرار: هر روز"));
  fireEvent.press(screen.getByLabelText("هر چند روز یک‌بار؛ غیرفعال"));
  fireEvent.press(screen.getByText("تأیید"));
  fireEvent.press(screen.getByText("ادامه"));
  await waitFor(() => expect(mockNext).toHaveBeenCalled());
  expect(useReminderDraftStore.getState().draft).toMatchObject({ pattern: "everyXDays", schedule: { everyXDays: 3 } });
  expect(useReminderDraftStore.getState().draft.schedule?.times).toHaveLength(24);
  expect(validateReminderDraft(useReminderDraftStore.getState().draft).valid).toBe(true);
});
