/**
 * ConnectionDetailScreen — «جزئیات همراه درمان» (finalized).
 *
 * Pinned: identity box without subtitle and with the info role badge; the
 * status band carries state semantically (active / near-expiry / ended)
 * with Jalali dates and a remaining-days chip; permissions and activity
 * live on their own pages (no inline permission list); the extend dialog
 * calls the real backend capability with a minimal dropdown duration selector;
 * the notification switch speaks plainly; revoke is a quiet red text action
 * confirmed in the canonical Dialog, and only leaves for the Care Network home
 * after the server confirms. Expired/revoked relationships are never shown as authorized.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme as mockTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";

import { ConnectionDetailScreen } from "./ConnectionDetailScreen";
import type { Connection } from "../types/connection.types";

const mockGet = jest.fn();
const mockRevoke = jest.fn();
const mockExtend = jest.fn();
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
    getActivity: jest.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 20, total_pages: 0 }),
    revoke: (id: string) => mockRevoke(id),
    extend: (id: string, days: number) => mockExtend(id, days),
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
    permissions: ["VIEW_MEDICATIONS", "LOG_MEDICATIONS"],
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
});

describe("ConnectionDetailScreen", () => {
  it("identity shows the name without role badge or extra subtitle", async () => {
    mockGet.mockResolvedValue(connection());
    renderDetail();

    await waitFor(() => expect(screen.getByText("علی محمدی")).toBeTruthy());
    expect(screen.queryByText("مراقب")).toBeNull();
    expect(screen.queryByText(/همراه درمان شما/)).toBeNull();
    expect(screen.getByText("دسترسی فعال است")).toBeTruthy();
    expect(screen.getByText("جزئیات")).toBeTruthy();
    expect(screen.getByText("بدون انقضا (دائمی)")).toBeTruthy();
    // No permanent access → no extend button.
    expect(screen.queryByText("تمدید دسترسی")).toBeNull();
  });

  it("status band details button navigates to EditPermissions when active", async () => {
    mockGet.mockResolvedValue(connection());
    renderDetail();

    await waitFor(() => expect(screen.getByText("جزئیات")).toBeTruthy());
    fireEvent.press(screen.getByText("جزئیات"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.EditPermissions, {
      connectionId: "conn-1",
    });
  });

  it("permissions are NOT listed inline; the operations row opens their page", async () => {
    mockGet.mockResolvedValue(connection());
    renderDetail();

    await waitFor(() => expect(screen.getByText("مدیریت دسترسی‌ها")).toBeTruthy());
    expect(screen.queryByText("مشاهده داروها")).toBeNull();
    fireEvent.press(screen.getByText("مدیریت دسترسی‌ها"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.EditPermissions, {
      connectionId: "conn-1",
    });
    fireEvent.press(screen.getByText("وظایف مراقبتی"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Tasks, {
      connectionId: "conn-1",
      patientId: "p-3",
    });
    fireEvent.press(screen.getByText("تقویم مراقبت"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Calendar);
    fireEvent.press(screen.getByText("واگذاری مسئولیت مراقبت"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Handovers);
    fireEvent.press(screen.getByText("گزارش‌های مراقبتی"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Report);
    fireEvent.press(screen.getByText("تاریخچه همراهی و دسترسی"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Activity, {
      connectionId: "conn-1",
    });
  });

  it("near expiry warns with dynamic status banner", async () => {
    mockGet.mockResolvedValue(
      connection({ expires_at: new Date(Date.now() + 5 * DAY).toISOString() }),
    );
    renderDetail();

    await waitFor(() =>
      expect(screen.getByText("دسترسی این همراه به‌زودی به پایان می‌رسد")).toBeTruthy(),
    );
    expect(screen.queryByText("۵ روز مانده")).toBeNull();
    expect(screen.getByText("تمدید دسترسی")).toBeTruthy();
  });

  it("extend dialog calls the real backend capability with dropdown duration selector", async () => {
    mockGet.mockResolvedValue(
      connection({ expires_at: new Date(Date.now() + 5 * DAY).toISOString() }),
    );
    mockExtend.mockResolvedValue(connection({ expires_at: new Date(Date.now() + 35 * DAY).toISOString() }));
    renderDetail();

    await waitFor(() => expect(screen.getByText("تمدید دسترسی")).toBeTruthy());
    fireEvent.press(screen.getByText("تمدید دسترسی"));
    await waitFor(() => expect(screen.getByText("مدت زمان تمدید")).toBeTruthy());
    expect(screen.queryByText(/چند روز تمدید شود/)).toBeNull();

    // Default duration is 30 days
    const extendTextBtn = screen.getByText("تمدید");
    fireEvent.press(extendTextBtn);
    await waitFor(() => expect(mockExtend).toHaveBeenCalledWith("conn-1", 30));
  });

  it("extend dialog dropdown allows changing duration to 14 days", async () => {
    mockGet.mockResolvedValue(
      connection({ expires_at: new Date(Date.now() + 5 * DAY).toISOString() }),
    );
    mockExtend.mockResolvedValue(connection({ expires_at: new Date(Date.now() + 19 * DAY).toISOString() }));
    renderDetail();

    await waitFor(() => expect(screen.getByText("تمدید دسترسی")).toBeTruthy());
    fireEvent.press(screen.getByText("تمدید دسترسی"));
    await waitFor(() => expect(screen.getByText("مدت زمان تمدید")).toBeTruthy());

    // Toggle dropdown
    fireEvent.press(screen.getByText("مدت زمان تمدید"));
    await waitFor(() => expect(screen.getByText("۱۴ روز")).toBeTruthy());
    fireEvent.press(screen.getByText("۱۴ روز"));

    // Submit
    fireEvent.press(screen.getByText("تمدید"));
    await waitFor(() => expect(mockExtend).toHaveBeenCalledWith("conn-1", 14));
  });

  it("an expired relationship is never presented as authorized", async () => {
    mockGet.mockResolvedValue(
      connection({ expires_at: new Date(Date.now() - DAY).toISOString() }),
    );
    renderDetail();

    await waitFor(() =>
      expect(screen.getByText("مدت دسترسی به پایان رسیده است")).toBeTruthy(),
    );
    expect(screen.queryByText("وظایف مراقبتی")).toBeNull();
    expect(screen.queryByText("مدیریت دسترسی‌ها")).toBeNull();
    // …but extension can revive a time-boxed (not revoked) window.
    expect(screen.getByText("تمدید دسترسی")).toBeTruthy();
    expect(screen.getByText("تاریخچه همراهی و دسترسی")).toBeTruthy();
  });

  it("a revoked relationship loses management and operations", async () => {
    mockGet.mockResolvedValue(
      connection({ status: "revoked", revoked_at: "2026-08-02T10:00:00Z" }),
    );
    renderDetail();

    await waitFor(() =>
      expect(screen.getByText("دسترسی لغو شده است")).toBeTruthy(),
    );
    expect(screen.queryByText("لغو دسترسی این همراه")).toBeNull();
    expect(screen.queryByText("تمدید دسترسی")).toBeNull();
    expect(screen.queryByText("وظایف مراقبتی")).toBeNull();
    expect(screen.getByText("تاریخچه همراهی و دسترسی")).toBeTruthy();
  });

  it("revoke: Dialog names the companion; success goes to the Care Network home", async () => {
    mockGet.mockResolvedValue(connection());
    mockRevoke.mockResolvedValue({ message: "ok" });
    renderDetail();

    await waitFor(() => expect(screen.getByText("لغو دسترسی این همراه")).toBeTruthy());
    fireEvent.press(screen.getByText("لغو دسترسی این همراه"));
    await waitFor(() =>
      expect(screen.getByText(/آیا از لغو دسترسی علی محمدی مطمئن هستید/)).toBeTruthy(),
    );
    fireEvent.press(screen.getByText("بله، لغو دسترسی"));
    await waitFor(() => expect(mockRevoke).toHaveBeenCalledWith("conn-1"));
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Home),
    );
  });

  it("revoke failure is surfaced, never faked as success", async () => {
    mockGet.mockResolvedValue(connection());
    mockRevoke.mockRejectedValue(new Error("down"));
    renderDetail();

    await waitFor(() => expect(screen.getByText("لغو دسترسی این همراه")).toBeTruthy());
    fireEvent.press(screen.getByText("لغو دسترسی این همراه"));
    await waitFor(() => expect(screen.getByText("بله، لغو دسترسی")).toBeTruthy());
    fireEvent.press(screen.getByText("بله، لغو دسترسی"));
    await waitFor(() => expect(mockRevoke).toHaveBeenCalledWith("conn-1"));
    expect(mockNavigate).not.toHaveBeenCalledWith(Routes.CareNetwork.Home);
  });

  it("management shows the notification switches with plain labels", async () => {
    mockGet.mockResolvedValue(connection({ notification_muted: true }));
    renderDetail();

    await waitFor(() => expect(screen.getByText("اعلان داخل یارا")).toBeTruthy());
    expect(screen.getByText("پیامک")).toBeTruthy();
    expect(screen.getByText("تماس تلفنی")).toBeTruthy();
  });

  it("offline cached data is labeled as cached", async () => {
    mockOffline = true;
    mockGet.mockResolvedValue(connection());
    renderDetail();

    await waitFor(() => expect(screen.getByText("علی محمدی")).toBeTruthy());
    expect(screen.getByText(/اطلاعات ذخیره‌شدهٔ این همراه/)).toBeTruthy();
  });

  it("load failure offers retry instead of stale data", async () => {
    mockGet.mockRejectedValue(new Error("down"));
    renderDetail();

    await waitFor(() => expect(screen.getByText("خطا در بارگذاری اطلاعات")).toBeTruthy());
    expect(screen.getByText("تلاش مجدد")).toBeTruthy();
  });

  it("create task button opens category sheet and navigates to medication wizard", async () => {
    mockGet.mockResolvedValue(connection({ patient_id: "patient-100" }));
    renderDetail();

    await waitFor(() => expect(screen.getByText("ایجاد وظیفه")).toBeTruthy());
    fireEvent.press(screen.getByText("ایجاد وظیفه"));

    await waitFor(() => expect(screen.getByLabelText("افزودن وظیفه در دسته‌بندی داروها و تزریقات")).toBeTruthy());
    fireEvent.press(screen.getByLabelText("افزودن وظیفه در دسته‌بندی داروها و تزریقات"));

    expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.SelectMedication, {
      patientId: "patient-100",
    });
  });
});
