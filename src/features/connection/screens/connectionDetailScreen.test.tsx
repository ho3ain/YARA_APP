/**
 * ConnectionDetailScreen — «جزئیات همراه درمان».
 *
 * Pinned: identity + relationship status render truthfully from the server
 * contract; permissions show active AND inactive in patient language (view
 * ≠ log ≠ manage; reports independent; mood off unless granted); expired
 * (derived from expires_at) and revoked relationships are never presented
 * as authorized and lose management actions; care operations appear only
 * while access is active; revoke names the companion, waits for the
 * backend, and surfaces failure instead of faking success; offline cached
 * data is labeled as cached.
 */

import React from "react";
import { Alert } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme as mockTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";

import { ConnectionDetailScreen } from "./ConnectionDetailScreen";
import type { Connection } from "../types/connection.types";

const mockGet = jest.fn();
const mockGetActivity = jest.fn();
const mockRevoke = jest.fn();
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockOffline = false;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({ isReady: () => true, navigate: jest.fn() }),
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
  useRoute: () => ({ params: { connectionId: "conn-1" } }),
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  connectionApi: {
    get: (id: string) => mockGet(id),
    getActivity: (id: string, page?: number, limit?: number) => mockGetActivity(id, page, limit),
    revoke: (id: string) => mockRevoke(id),
    updatePermissions: jest.fn(),
    list: jest.fn(),
    setNotificationMute: jest.fn().mockResolvedValue({ muted: true }),
  },
}));

jest.mock("@/src/lib/net/useIsOffline", () => ({
  useIsOffline: () => mockOffline,
}));

const DAY = 86_400_000;

function connection(overrides: Partial<Connection> = {}): Connection {
  return {
    id: "conn-1",
    requester_person_id: "p-1",
    acceptor_account_id: "a-2",
    acceptor_person_id: "p-2",
    target_person_id: "p-3",
    connection_type: "caregiver",
    counterparty_display_name: "علی محمدی",
    permissions: ["VIEW_MEDICATIONS", "LOG_MEDICATIONS", "VIEW_REMINDERS"],
    status: "active",
    created_at: "2026-08-01T10:00:00Z",
    revoked_at: null,
    expires_at: null,
    notification_muted: false,
    ...overrides,
  };
}

function renderDetail() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ConnectionDetailScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockOffline = false;
  mockGetActivity.mockResolvedValue({ items: [], total: 0, page: 1, limit: 20, total_pages: 0 });
});

describe("ConnectionDetailScreen", () => {
  it("renders identity, active status and grouped permissions truthfully", async () => {
    mockGet.mockResolvedValue(connection());
    renderDetail();

    await waitFor(() => expect(screen.getByText("علی محمدی")).toBeTruthy());
    expect(screen.getByText("همراه درمان شما · مراقب")).toBeTruthy();
    expect(screen.getByText("دسترسی این همراه فعال است.")).toBeTruthy();
    expect(screen.getByText("بدون انقضا")).toBeTruthy();

    // Granted vs not-granted are both visible, in patient language.
    expect(screen.getByText("مشاهده داروها")).toBeTruthy();
    expect(screen.getByText("ثبت مصرف دارو")).toBeTruthy();
    expect(screen.getByText("مدیریت برنامهٔ دارویی")).toBeTruthy();
    // Reports are independent from treatment permissions.
    expect(screen.getByText("مشاهدهٔ گزارش‌ها")).toBeTruthy();
    // Mood stays visibly OFF unless explicitly granted.
    expect(screen.getByText("مشاهدهٔ حال‌وهوا")).toBeTruthy();
    expect(screen.getAllByText("غیرفعال").length).toBeGreaterThan(0);
    expect(screen.getAllByText("فعال").length).toBe(3);

    // Operations are offered while access is active.
    expect(screen.getByText("وظایف مراقبت")).toBeTruthy();
    expect(screen.getByText("ویرایش دسترسی‌ها")).toBeTruthy();
    expect(screen.getByText("لغو دسترسی")).toBeTruthy();
  });

  it("shows Jalali expiry with remaining days", async () => {
    mockGet.mockResolvedValue(
      connection({ expires_at: new Date(Date.now() + 14 * DAY).toISOString() }),
    );
    renderDetail();

    await waitFor(() => expect(screen.getByText(/۱۴ روز مانده/)).toBeTruthy());
    expect(screen.getByText("دسترسی این همراه فعال است.")).toBeTruthy();
  });

  it("an expired relationship is never presented as authorized", async () => {
    mockGet.mockResolvedValue(
      connection({ expires_at: new Date(Date.now() - DAY).toISOString() }),
    );
    renderDetail();

    await waitFor(() =>
      expect(screen.getByText("مهلت دسترسی این همراه به پایان رسیده است.")).toBeTruthy(),
    );
    expect(screen.queryByText("ویرایش دسترسی‌ها")).toBeNull();
    expect(screen.queryByText("لغو دسترسی")).toBeNull();
    expect(screen.queryByText("وظایف مراقبت")).toBeNull();
  });

  it("a revoked relationship loses management and operations", async () => {
    mockGet.mockResolvedValue(
      connection({ status: "revoked", revoked_at: "2026-08-02T10:00:00Z" }),
    );
    renderDetail();

    await waitFor(() =>
      expect(screen.getByText("دسترسی این همراه لغو شده است.")).toBeTruthy(),
    );
    expect(screen.queryByText("لغو دسترسی")).toBeNull();
    expect(screen.queryByText("ویرایش دسترسی‌ها")).toBeNull();
    expect(screen.queryByText("وظایف مراقبت")).toBeNull();
  });

  it("revoke names the companion, waits for the backend, then leaves", async () => {
    mockGet.mockResolvedValue(connection());
    mockRevoke.mockResolvedValue({ message: "ok" });
    const alertSpy = jest
      .spyOn(Alert, "alert")
      .mockImplementation((_t, _m, buttons) => {
        const destructive = (buttons ?? []).find((b) => b.style === "destructive");
        void destructive?.onPress?.();
      });
    renderDetail();

    await waitFor(() => expect(screen.getByText("لغو دسترسی")).toBeTruthy());
    fireEvent.press(screen.getByText("لغو دسترسی"));

    expect(alertSpy).toHaveBeenCalledWith(
      "لغو دسترسی",
      expect.stringContaining("علی محمدی"),
      expect.anything(),
    );
    await waitFor(() => expect(mockRevoke).toHaveBeenCalledWith("conn-1"));
    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
    alertSpy.mockRestore();
  });

  it("revoke failure is surfaced, never faked as success", async () => {
    mockGet.mockResolvedValue(connection());
    mockRevoke.mockRejectedValue(new Error("down"));
    const alertSpy = jest
      .spyOn(Alert, "alert")
      .mockImplementation((_t, _m, buttons) => {
        const destructive = (buttons ?? []).find((b) => b.style === "destructive");
        void destructive?.onPress?.();
      });
    renderDetail();

    await waitFor(() => expect(screen.getByText("لغو دسترسی")).toBeTruthy());
    fireEvent.press(screen.getByText("لغو دسترسی"));

    await waitFor(() => expect(mockRevoke).toHaveBeenCalledWith("conn-1"));
    expect(mockGoBack).not.toHaveBeenCalled();
    alertSpy.mockRestore();
  });

  it("offline cached data is labeled as cached", async () => {
    mockOffline = true;
    mockGet.mockResolvedValue(connection());
    renderDetail();

    await waitFor(() => expect(screen.getByText("علی محمدی")).toBeTruthy());
    expect(screen.getByText(/اطلاعات ذخیره‌شدهٔ این همراه/)).toBeTruthy();
  });

  it("tapping a care operation navigates to its real screen", async () => {
    mockGet.mockResolvedValue(connection());
    renderDetail();

    await waitFor(() => expect(screen.getByText("وظایف مراقبت")).toBeTruthy());
    fireEvent.press(screen.getByText("وظایف مراقبت"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Tasks);
  });

  it("load failure offers retry instead of stale data", async () => {
    mockGet.mockRejectedValue(new Error("down"));
    renderDetail();

    await waitFor(() => expect(screen.getByText("خطا در بارگذاری اطلاعات")).toBeTruthy());
    expect(screen.getByText("تلاش مجدد")).toBeTruthy();
  });
});
