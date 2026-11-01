import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { useReminderDraftStore } from "../state/reminderDraftStore";
import { ReminderReviewScreen } from "./ReminderReviewScreen";
const mockTheme = lightTheme;
const mockMeasurement = jest.fn().mockResolvedValue({});
const mockPermission = jest.fn();
jest.mock("@/src/lib/settings/notificationChannel", () => ({ readNotificationPermission: () => mockPermission() }));
jest.mock("@/src/lib/settings/notificationsRuntime", () => ({ loadNotificationsModule: () => ({ requestPermissionsAsync: jest.fn() }) }));
beforeEach(() => { mockMeasurement.mockClear(); mockPermission.mockReset().mockResolvedValue({ readable: true, granted: true, canAsk: true }); });
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }), createNavigationContainerRef: () => ({ isReady: () => false }) }));
jest.mock("@/src/features/treatment/hooks/useMedications", () => ({ useCreatePatientMedication: () => ({ mutateAsync: jest.fn() }), useCreateMedicationPlan: () => ({ mutateAsync: jest.fn() }) }));
jest.mock("@/src/features/treatment/hooks/useMeasurements", () => ({ useCreateMeasurementPlan: () => ({ mutateAsync: mockMeasurement }) }));
jest.mock("@/src/features/treatment/hooks/useActivities", () => ({ useCreateActivityPlan: () => ({ mutateAsync: jest.fn() }) }));
jest.mock("@/src/features/treatment/hooks/useSymptoms", () => ({ useCreateSymptomPlan: () => ({ mutateAsync: jest.fn() }) }));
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
