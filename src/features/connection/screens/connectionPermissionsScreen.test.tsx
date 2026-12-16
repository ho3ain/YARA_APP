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
  it("renders Step 1 with top title, progressbar, alias input, optional role picker, and single-line notice", () => {
    renderScreen();

    expect(screen.getByText("دعوت از دیگران")).toBeTruthy();
    expect(screen.getByText("چه کسی را دعوت می‌کنید؟")).toBeTruthy();
    expect(screen.getByLabelText("مرحله 1 از 3")).toBeTruthy();
    expect(screen.getByText("نام مستعار")).toBeTruthy();
    expect(screen.getByPlaceholderText("مثال: مادر، همسر، پرستار")).toBeTruthy();
    expect(screen.getByText("نسبت یا نقش")).toBeTruthy();
    expect(screen.getByText("انتخاب کنید (اختیاری)")).toBeTruthy();
    expect(
      screen.getByText(
        "شما در مرحله بعد دقیقاً مشخص می‌کنید این فرد به چه بخش‌هایی دسترسی داشته باشد.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("ادامه")).toBeTruthy();
  });

  it("can enter alias, open role picker sheet, select a relationship, and proceed to Step 2", async () => {
    renderScreen();

    const input = screen.getByPlaceholderText("مثال: مادر، همسر، پرستار");
    fireEvent.changeText(input, "مادر مهربان");

    // Open Role Picker Sheet
    fireEvent.press(screen.getByText("انتخاب کنید (اختیاری)"));

    // Sheet is visible with options
    await waitFor(() => {
      expect(screen.getByText("والد (مادر / پدر)")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("والد (مادر / پدر)"));

    // Confirm sheet selection
    fireEvent.press(screen.getByText("تأیید نسبت"));

    // Now role shows selected on Step 1
    await waitFor(() => {
      expect(screen.getByText("والد (مادر / پدر)")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("ادامه"));

    // Now in Step 2:
    await waitFor(() => {
      expect(screen.getByText("دسترسی‌های همراه")).toBeTruthy();
      expect(screen.getByText("تعیین دسترسی‌ها")).toBeTruthy();
      expect(screen.getByLabelText("مرحله 2 از 3")).toBeTruthy();
      expect(screen.getByText("مادر مهربان")).toBeTruthy();
      expect(screen.getByText("والد (مادر / پدر)")).toBeTruthy();
      expect(screen.getByText("اطلاعات و برنامه داروها")).toBeTruthy();
      expect(screen.getByText("علائم و وضعیت روحی")).toBeTruthy();
      expect(screen.getByText("داده‌های حساس")).toBeTruthy();
    });
  });

  it("allows selecting custom role, typing title, and confirming", async () => {
    renderScreen();

    // Open Role Picker Sheet
    fireEvent.press(screen.getByText("انتخاب کنید (اختیاری)"));

    await waitFor(() => {
      expect(screen.getByText("سایر / نقش دلخواه")).toBeTruthy();
    });

    fireEvent.press(screen.getByText("سایر / نقش دلخواه"));

    // Custom role input appears
    const customInput = await screen.findByPlaceholderText(
      "عنوان نقش مورد نظر را بنویسید (مثال: پرستار شب، همسایه)",
    );
    fireEvent.changeText(customInput, "پرستار شب");

    // Press confirm button
    const confirmBtn = screen.getByText("تأیید نسبت");
    fireEvent.press(confirmBtn);

    // Screen now shows custom role
    await waitFor(() => {
      expect(screen.getByText("پرستار شب")).toBeTruthy();
    });
  });

  it("Step 2 renders professional finite duration options: 30, 60, and 90 days without 'بدون انقضا'", async () => {
    renderScreen();

    fireEvent.press(screen.getByText("ادامه"));

    await waitFor(() => {
      expect(screen.getByText("مدت اعتبار این اتصال")).toBeTruthy();
      expect(screen.queryByText("بدون انقضا")).toBeNull();
      expect(screen.getByText("۳۰ روز")).toBeTruthy();
      expect(screen.getByText("۶۰ روز")).toBeTruthy();
      expect(screen.getByText("۹۰ روز")).toBeTruthy();
      expect(screen.getByText("پیش‌فرض")).toBeTruthy();
    });
  });

  it("Step 2 allows selecting permissions and creates connection request", async () => {
    renderScreen();

    const input = screen.getByPlaceholderText("مثال: مادر، همسر، پرستار");
    fireEvent.changeText(input, "همسر");
    fireEvent.press(screen.getByText("ادامه"));

    await waitFor(() => expect(screen.getByText("تعیین دسترسی‌ها")).toBeTruthy());

    // Toggle a permission (add LOG_MEASUREMENTS)
    const logVitalsCheck = screen.getByLabelText("ثبت اندازه‌گیری");
    fireEvent.press(logVitalsCheck);

    const submitBtn = screen.getByText("ایجاد کد و دعوت‌نامه");
    fireEvent.press(submitBtn);

    await waitFor(() => {
      expect(mockCreateRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          connection_type: "caregiver",
          target_type: "patient",
          duration_days: 90,
          requested_permissions: expect.arrayContaining([
            "VIEW_MEDICATIONS",
            "VIEW_MEASUREMENTS",
            "LOG_MEASUREMENTS",
          ]),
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

  it("Step 2 renders default identity labels when alias or role are omitted", async () => {
    renderScreen();

    // Leave alias and role empty, proceed directly
    fireEvent.press(screen.getByText("ادامه"));

    await waitFor(() => {
      expect(screen.getByText("تعیین دسترسی‌ها")).toBeTruthy();
      expect(screen.getByText("همراه مراقبت")).toBeTruthy();
      expect(screen.getByText("بدون نقش مشخص")).toBeTruthy();
    });
  });

  it("Step 2 renders the 3 borderless guide items without bullet points or box title", async () => {
    renderScreen();

    fireEvent.press(screen.getByText("ادامه"));

    await waitFor(() => {
      expect(screen.getByText("تعیین دسترسی‌ها")).toBeTruthy();
      // Box title removed
      expect(screen.queryByText("راهنمای انتخاب دسترسی‌ها")).toBeNull();
      // 3 items present with descriptions
      expect(screen.getByText(/همراه فقط می‌تواند داده‌ها و گزارش‌ها را ببیند/)).toBeTruthy();
      expect(screen.getByText(/همراه می‌تواند مصرف دارو، اندازه‌گیری یا علامت جدید ثبت کند/)).toBeTruthy();
      expect(screen.getByText(/همراه امکان تغییر برنامه درمانی و تنظیمات را دارد/)).toBeTruthy();
    });
  });

  it("Step 2 disables the submit button when no permissions are selected", async () => {
    renderScreen();

    fireEvent.press(screen.getByText("ادامه"));
    await waitFor(() => expect(screen.getByText("تعیین دسترسی‌ها")).toBeTruthy());

    // Deselect default permissions (VIEW_MEDICATIONS & VIEW_MEASUREMENTS)
    fireEvent.press(screen.getByLabelText("مشاهده داروها"));
    fireEvent.press(screen.getByLabelText("مشاهده اندازه‌گیری‌ها"));

    // Button should now be disabled
    const submitBtn = screen.getByLabelText("ایجاد کد و دعوت‌نامه");
    expect(submitBtn.props.accessibilityState.disabled).toBe(true);
  });

  it("allows navigating back from Step 2 to Step 1", async () => {
    renderScreen();

    fireEvent.press(screen.getByText("ادامه"));
    await waitFor(() => expect(screen.getByText("تعیین دسترسی‌ها")).toBeTruthy());

    // Back button in header or 'تغییر' button in summary card
    fireEvent.press(screen.getByText("تغییر"));
    await waitFor(() => expect(screen.getByText("چه کسی را دعوت می‌کنید؟")).toBeTruthy());
  });
});
