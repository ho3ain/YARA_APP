import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { useReminderDraftStore } from "../state/reminderDraftStore";
import { ReminderReviewScreen } from "./ReminderReviewScreen";
const mockTheme = lightTheme;
const mockMeasurement = jest.fn().mockResolvedValue({});
const mockActivity = jest.fn().mockResolvedValue({});
const mockMood = jest.fn().mockResolvedValue({});
const mockPermission = jest.fn();
jest.mock("@/src/lib/settings/notificationChannel", () => ({ readNotificationPermission: () => mockPermission() }));
jest.mock("@/src/lib/settings/notificationsRuntime", () => ({ loadNotificationsModule: () => ({ requestPermissionsAsync: jest.fn() }) }));
beforeEach(() => { mockMeasurement.mockClear(); mockActivity.mockClear(); mockMood.mockClear(); mockPermission.mockReset().mockResolvedValue({ readable: true, granted: true, canAsk: true }); });
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }), createNavigationContainerRef: () => ({ isReady: () => false }) }));
jest.mock("@/src/features/treatment/hooks/useMedications", () => ({ useCreatePatientMedication: () => ({ mutateAsync: jest.fn() }), useCreateMedicationPlan: () => ({ mutateAsync: jest.fn() }) }));
jest.mock("@/src/features/treatment/hooks/useMeasurements", () => ({ useCreateMeasurementPlan: () => ({ mutateAsync: mockMeasurement }) }));
jest.mock("@/src/features/treatment/hooks/useActivities", () => ({ useCreateActivityPlan: () => ({ mutateAsync: mockActivity }) }));
jest.mock("@/src/features/treatment/hooks/useSymptoms", () => ({ useCreateSymptomPlan: () => ({ mutateAsync: mockMood }) }));
it.each([
  ["measurement", "measurementDetails", { definitionId: "id", displayName: "وزن", valueType: "single", unitCode: "kg" }, "وزن"],
  ["activity", "activityDetails", { templateId: "id", displayName: "آب", metricType: "volume", unitCode: "لیوان" }, "آب"],
  ["mood", "symptomDetails", { symptomId: "id", displayName: "حال روحی" }, "حال روحی"],
] as const)("shows recipient, schedule and the chosen %s target in the shared review design", (type, key, details, name) => {
  useReminderDraftStore.setState({ draft: { targetType: type, [key]: details, recipient: { id: "me", name: "خودم" }, pattern: "daily", schedule: { times: [{ hour: 8, minute: 0 }] }, startDate: "2026-11-01" }, isInitialized: true, mode: "create" });
  render(<ReminderReviewScreen />);
  expect(screen.getByText("مرور برنامه")).toBeTruthy();
  expect(screen.getAllByText(name).length).toBeGreaterThan(0);
  expect(screen.getByText("خودم")).toBeTruthy();
  expect(screen.getByText("۰۸:۰۰")).toBeTruthy();
  expect(screen.getByLabelText("پیشرفت ثبت یادآور")).toBeTruthy();
});

it("rechecks permission at final submission and never creates a timed plan while denied", async () => {
  mockPermission.mockResolvedValue({ readable: true, granted: false, canAsk: false });
  useReminderDraftStore.setState({ draft: { targetType: "measurement", measurementDetails: { definitionId: "id", displayName: "وزن", valueType: "single", unitCode: "kg" }, recipient: { id: "me", name: "خودم" }, pattern: "daily", schedule: { times: [{ hour: 8, minute: 0 }] }, startDate: "2026-11-01" }, isInitialized: true, mode: "create" });
  render(<ReminderReviewScreen />);
  fireEvent.press(screen.getByText("تأیید و ثبت نهایی"));
  await waitFor(() => expect(screen.getByText("اجازهٔ اعلان‌ها را فعال کنید")).toBeTruthy());
  expect(screen.getByText("باز کردن تنظیمات")).toBeTruthy();
  expect(mockMeasurement).not.toHaveBeenCalled();
});

it.each([
  ["activity", "activityDetails", { templateId: "id", displayName: "آب", metricType: "volume", unitCode: "لیوان" }],
  ["mood", "symptomDetails", { symptomId: "id", displayName: "حال روحی" }],
] as const)("blocks timed %s submission while permission is denied", async (type, key, details) => {
  mockPermission.mockResolvedValue({ readable: true, granted: false, canAsk: false });
  useReminderDraftStore.setState({ draft: { targetType: type, [key]: details, recipient: { id: "me", name: "خودم" }, pattern: "daily", schedule: { times: [{ hour: 8, minute: 0 }] }, startDate: "2026-11-01" }, isInitialized: true, mode: "create" });
  render(<ReminderReviewScreen />);
  fireEvent.press(screen.getByText("تأیید و ثبت نهایی"));
  await waitFor(() => expect(screen.getByText("باز کردن تنظیمات")).toBeTruthy());
  expect(mockActivity).not.toHaveBeenCalled();
  expect(mockMood).not.toHaveBeenCalled();
});

it.each([
  ["activity", "daily", "daily"], ["activity", "weekly", "specific_weekdays"],
  ["activity", "everyXDays", "every_x_days"], ["activity", "none", "as_needed"],
  ["mood", "daily", "DAILY"], ["mood", "weekly", "WEEKLY_DAYS"],
  ["mood", "everyXDays", "EVERY_X_DAYS"], ["mood", "none", "AS_NEEDED"],
] as const)("submits the %s %s schedule without changing its meaning", async (type, pattern, frequency) => {
  const schedule = pattern === "none" ? {} : { times: [{ hour: 8, minute: 0 }, { hour: 10, minute: 0 }], ...(pattern === "weekly" ? { daysOfWeek: [0, 1, 6] } : {}), ...(pattern === "everyXDays" ? { everyXDays: 3 } : {}) };
  useReminderDraftStore.setState({ draft: { targetType: type, ...(type === "activity" ? { activityDetails: { templateId: "activity", displayName: "پیاده‌روی", metricType: "completion", unitCode: null } } : {}), recipient: { id: "me", name: "خودم" }, pattern, schedule, startDate: "2026-11-01" }, isInitialized: true, mode: "create" });
  render(<ReminderReviewScreen />);
  fireEvent.press(screen.getByText("تأیید و ثبت نهایی"));
  const mutation = type === "activity" ? mockActivity : mockMood;
  await waitFor(() => expect(mutation).toHaveBeenCalledTimes(1));
  const payload = mutation.mock.calls[0][0].payload;
  expect(payload.frequency_type).toBe(frequency);
  if (type === "mood") expect(payload.symptoms).toEqual([]);
  if (pattern === "weekly") expect(payload.frequency_config.days_of_week).toEqual([7, 1, 6]);
  if (pattern === "everyXDays") expect(payload.frequency_config).toMatchObject({ interval_days: 3, schedule_version: 2, reminder_times: ["08:00:00", "10:00:00"] });
  if (pattern === "none") expect(mockPermission).not.toHaveBeenCalled();
});
