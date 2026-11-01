import React from "react";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { Linking, Text } from "react-native";
import { lightTheme } from "@/src/theme/light";
import { readNotificationPermission } from "@/src/lib/settings/notificationChannel";
import { loadNotificationsModule } from "@/src/lib/settings/notificationsRuntime";
import { useNotificationPermissionGate } from "./useNotificationPermissionGate";

const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@/src/lib/settings/notificationChannel", () => ({ readNotificationPermission: jest.fn() }));
jest.mock("@/src/lib/settings/notificationsRuntime", () => ({ loadNotificationsModule: jest.fn() }));
jest.mock("@/src/components/layout/Screen", () => ({ Screen: ({ children }: { children: React.ReactNode }) => children }));
jest.mock("@/src/features/treatment/components/MedicationSelectionHeader", () => ({ MedicationSelectionHeader: () => null }));
jest.mock("@/src/components/ui/AppIcon", () => ({ AppIcon: () => null }));

const read = jest.mocked(readNotificationPermission);
const request = jest.fn();
const proceed = jest.fn();
function Harness() {
  const { requirePermission, permissionGate } = useNotificationPermissionGate();
  return <><Text onPress={() => void requirePermission(proceed)}>شروع</Text>{permissionGate}</>;
}
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Linking, "openSettings").mockResolvedValue();
  jest.mocked(loadNotificationsModule).mockReturnValue({ requestPermissionsAsync: request } as unknown as ReturnType<typeof loadNotificationsModule>);
});
afterEach(() => jest.restoreAllMocks());

it("offers system settings even when permission is unreadable, without pretending it is granted", async () => {
  read.mockResolvedValue({ readable: false, granted: false, canAsk: false });
  const screen = render(<Harness />);
  fireEvent.press(screen.getByText("شروع"));
  await waitFor(() => expect(screen.getByText("باز کردن تنظیمات")).toBeTruthy());
  fireEvent.press(screen.getByText("باز کردن تنظیمات"));
  await waitFor(() => expect(Linking.openSettings).toHaveBeenCalledTimes(1));
  fireEvent.press(screen.getByText("بررسی دوباره"));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(proceed).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
});

it("requests the OS permission and continues only after a successful recheck", async () => {
  read.mockResolvedValueOnce({ readable: true, granted: false, canAsk: true })
    .mockResolvedValue({ readable: true, granted: true, canAsk: true });
  request.mockResolvedValue({ granted: true });
  const screen = render(<Harness />);
  fireEvent.press(screen.getByText("شروع"));
  await waitFor(() => expect(screen.getByText("فعال‌سازی اعلان‌ها")).toBeTruthy());
  fireEvent.press(screen.getByText("فعال‌سازی اعلان‌ها"));
  await waitFor(() => expect(screen.getByText("ادامه")).toBeTruthy());
  expect(request).toHaveBeenCalledTimes(1);
  expect(proceed).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText("ادامه"));
  await waitFor(() => expect(proceed).toHaveBeenCalledTimes(1));
});

it("shows an actionable error if opening settings fails", async () => {
  read.mockResolvedValue({ readable: true, granted: false, canAsk: false });
  jest.mocked(Linking.openSettings).mockRejectedValueOnce(new Error("unavailable"));
  const screen = render(<Harness />);
  fireEvent.press(screen.getByText("شروع"));
  await waitFor(() => expect(screen.getByText("باز کردن تنظیمات")).toBeTruthy());
  await act(async () => { fireEvent.press(screen.getByText("باز کردن تنظیمات")); });
  expect(screen.getByText("باز کردن تنظیمات ممکن نشد. تنظیمات برنامه را در دستگاه باز کنید.")).toBeTruthy();
  expect(proceed).not.toHaveBeenCalled();
});
