/**
 * Tests for ConnectionPermissionsScreen — 4-Step Invitation Flow (Steps 1 & 2).
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";
import { ConnectionPermissionsScreen } from "./ConnectionPermissionsScreen";

const mockCreateRequest = jest.fn();
const mockGoBack = jest.fn();
const mockReplace = jest.fn();

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
  SafeAreaView: require("react-native").View,
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({ isReady: () => true, navigate: jest.fn() }),
  useNavigation: () => ({
    goBack: () => mockGoBack(),
    replace: (...args: unknown[]) => mockReplace(...args),
  }),
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  connectionApi: {
    createRequest: (payload: unknown) => mockCreateRequest(payload),
    list: jest.fn(),
    get: jest.fn(),
    getRequest: jest.fn(),
    regenerateRequest: jest.fn(),
    revokeRequest: jest.fn(),
    acceptRequest: jest.fn(),
    rejectRequest: jest.fn(),
    updatePermissions: jest.fn(),
    revoke: jest.fn(),
    lookup: jest.fn(),
  },
}));

let mockTheme = lightTheme;

function renderScreen() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ConnectionPermissionsScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockCreateRequest.mockResolvedValue({
    id: "req-123",
    code: "654321",
    qr_ref: "qr-123",
    expires_at: "2026-11-09T12:00:00Z",
  });
});

describe("ConnectionPermissionsScreen", () => {
  it("renders Step 1 (چه کسی را دعوت می‌کنید؟) with alias input and relationship chips", () => {
    renderScreen();

    expect(screen.getByText("دعوت از دیگران")).toBeTruthy();
    expect(screen.getByText("چه کسی را دعوت می‌کنید؟")).toBeTruthy();
    expect(screen.getByPlaceholderText("مثال: مادر، همسرم، پرستار روز")).toBeTruthy();
    expect(screen.getByText("همسر")).toBeTruthy();
    expect(screen.getByText("والد (مادر/پدر)")).toBeTruthy();
    expect(screen.getByText("پرستار / مراقب")).toBeTruthy();
    expect(screen.getByText("شفافیت و امنیت دسترسی‌ها")).toBeTruthy();
    expect(screen.getByText("ادامه: تعیین دسترسی‌ها")).toBeTruthy();
  });

  it("can enter companion alias, select relationship, and proceed to Step 2", async () => {
    renderScreen();

    const input = screen.getByPlaceholderText("مثال: مادر، همسرم، پرستار روز");
    fireEvent.changeText(input, "مادر مهربان");

    fireEvent.press(screen.getByText("والد (مادر/پدر)"));

    fireEvent.press(screen.getByText("ادامه: تعیین دسترسی‌ها"));

    // Now in Step 2:
    await waitFor(() => {
      expect(screen.getByText("دسترسی‌های همراه")).toBeTruthy();
      expect(screen.getByText(/دعوت برای: مادر مهربان/)).toBeTruthy();
      expect(screen.getByText("اطلاعات و برنامه داروها")).toBeTruthy();
      expect(screen.getByText("علائم و وضعیت روحی")).toBeTruthy();
      expect(screen.getByText("داده‌های حساس")).toBeTruthy();
    });
  });

  it("Step 2 does NOT have 'بدون انقضا' (only finite duration options: 30, 90, 180, 365 days)", async () => {
    renderScreen();

    fireEvent.press(screen.getByText("ادامه: تعیین دسترسی‌ها"));

    await waitFor(() => {
      expect(screen.getByText("مدت اعتبار این اتصال")).toBeTruthy();
      expect(screen.queryByText("بدون انقضا")).toBeNull();
      expect(screen.getByText("۳۰ روز")).toBeTruthy();
      expect(screen.getByText("۹۰ روز (پیش‌فرض)")).toBeTruthy();
      expect(screen.getByText("۱۸۰ روز (۶ ماه)")).toBeTruthy();
      expect(screen.getByText("یک سال")).toBeTruthy();
    });
  });

  it("Step 2 allows selecting permissions and creates connection request", async () => {
    renderScreen();

    const input = screen.getByPlaceholderText("مثال: مادر، همسرم، پرستار روز");
    fireEvent.changeText(input, "همسر");
    fireEvent.press(screen.getByText("ادامه: تعیین دسترسی‌ها"));

    await waitFor(() => expect(screen.getByText("دسترسی‌های همراه")).toBeTruthy());

    // Toggle a permission
    const vitalsCheck = screen.getByLabelText("مشاهده اندازه‌گیری‌ها");
    fireEvent.press(vitalsCheck);

    const submitBtn = screen.getByText("ایجاد کد و دعوت‌نامه");
    fireEvent.press(submitBtn);

    await waitFor(() => {
      expect(mockCreateRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          connection_type: "caregiver",
          target_type: "patient",
          duration_days: 90,
          requested_permissions: expect.arrayContaining(["VIEW_MEDICATIONS", "VIEW_MEASUREMENTS"]),
        }),
      );
      expect(mockReplace).toHaveBeenCalledWith(
        Routes.CareNetwork.Code,
        expect.objectContaining({
          connectionRequestId: "req-123",
          code: "654321",
        }),
      );
    });
  });

  it("allows navigating back from Step 2 to Step 1", async () => {
    renderScreen();

    fireEvent.press(screen.getByText("ادامه: تعیین دسترسی‌ها"));
    await waitFor(() => expect(screen.getByText("دسترسی‌های همراه")).toBeTruthy());

    // Back button in header or 'تغییر' button in summary card
    fireEvent.press(screen.getByText("تغییر"));
    await waitFor(() => expect(screen.getByText("چه کسی را دعوت می‌کنید؟")).toBeTruthy());
  });
});
