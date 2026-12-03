import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { useReminderDraftStore } from "../state/reminderDraftStore";
import { ReminderReviewScreen } from "./ReminderReviewScreen";
const mockTheme = lightTheme;
const mockMeasurement = jest.fn().mockResolvedValue({});
const mockActivity = jest.fn().mockResolvedValue({});
const mockMood = jest.fn().mockResolvedValue({});
const mockPermission = jest.fn();
const mockRequestPermission = jest.fn();
jest.mock("@/src/lib/settings/notificationChannel", () => ({ readNotificationPermission: () => mockPermission() }));
jest.mock("@/src/lib/settings/notificationsRuntime", () => ({
  loadNotificationsModule: () => ({ requestPermissionsAsync: mockRequestPermission }),
  areLocalNotificationsActive: () => false,
}));
beforeEach(() => { mockMeasurement.mockClear(); mockActivity.mockClear(); mockMood.mockClear(); mockPermission.mockReset().mockResolvedValue({ readable: true, granted: true, canAsk: true }); mockRequestPermission.mockReset(); });
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    reset: jest.fn(),
    getParent: () => ({ setOptions: jest.fn() }),
  }),
  createNavigationContainerRef: () => ({ isReady: () => false }),
}));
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

describe.each([
  ["denied", { readable: true, granted: false, canAsk: true }],
  ["unreadable", { readable: false, granted: false, canAsk: false }],
])("final submission with %s notification permission", (_status, permission) => {
  it.each([
    ["measurement", "measurementDetails", { definitionId: "id", displayName: "وزن", valueType: "single", unitCode: "kg" }, mockMeasurement],
    ["activity", "activityDetails", { templateId: "id", displayName: "آب", metricType: "volume", unitCode: "لیوان" }, mockActivity],
    ["mood", "symptomDetails", { symptomId: "id", displayName: "حال روحی" }, mockMood],
  ] as const)("creates a timed %s plan without checking or requesting permission", async (type, key, details, mutation) => {
    mockPermission.mockResolvedValue(permission);
    useReminderDraftStore.setState({ draft: { targetType: type, [key]: details, recipient: { id: "me", name: "خودم" }, pattern: "daily", schedule: { times: [{ hour: 8, minute: 0 }] }, startDate: "2026-11-01" }, isInitialized: true, mode: "create" });
    render(<ReminderReviewScreen />);
    fireEvent.press(screen.getByText("تأیید و ثبت نهایی"));
    await waitFor(() => expect(mutation).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("اجازهٔ اعلان‌ها را فعال کنید")).toBeNull();
    expect(mockPermission).not.toHaveBeenCalled();
    expect(mockRequestPermission).not.toHaveBeenCalled();
  });
});

it("prevents duplicate plan creation when submit is tapped twice before the first response", async () => {
  let resolveSubmission: (() => void) | undefined;
  mockMeasurement.mockImplementationOnce(() => new Promise((resolve) => {
    resolveSubmission = () => resolve({});
  }));
  useReminderDraftStore.setState({ draft: { targetType: "measurement", measurementDetails: { definitionId: "id", displayName: "وزن", valueType: "single", unitCode: "kg" }, recipient: { id: "me", name: "خودم" }, pattern: "daily", schedule: { times: [{ hour: 8, minute: 0 }] }, startDate: "2026-11-01" }, isInitialized: true, mode: "create" });
  render(<ReminderReviewScreen />);
  act(() => {
    fireEvent.press(screen.getByText("تأیید و ثبت نهایی"));
    fireEvent.press(screen.getByText("تأیید و ثبت نهایی"));
  });
  await waitFor(() => expect(mockMeasurement).toHaveBeenCalledTimes(1));
  await act(async () => { resolveSubmission?.(); });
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
  expect(mockPermission).not.toHaveBeenCalled();
  expect(mockRequestPermission).not.toHaveBeenCalled();
});
