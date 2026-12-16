/**
 * The Care Network home — the «who am I connected to?» list.
 *
 * Pinned here:
 * 1. RTL Circular connected caregivers avatar row / carousel with custom alias and quiet add button.
 * 2. 4-metric single horizontal row with emoji zero state, vertical dividers, and action text buttons.
 * 3. Conditional Invitations & Requests section (surfaces only when actionable items exist).
 * 4. Network Health actionable triage section (unassigned tasks, expired companion access, confirmation awaiting patient response).
 * 5. Role-specific flows for both patients and caregivers.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";

import { CareNetworkHomeScreen } from "./CareNetworkHomeScreen";
import { useCompanionCustomizationStore } from "../state/useCompanionCustomizationStore";
import type { Connection, ConnectionListResponse } from "../types/connection.types";

const mockList = jest.fn();
const mockCareTasksList = jest.fn();
const mockNavigate = jest.fn();
const mockRefNavigate = jest.fn();

let mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: (...args: unknown[]) => mockRefNavigate(...args),
  }),
  useNavigation: () => ({
    navigate: (...args: unknown[]) => mockNavigate(...args),
    goBack: jest.fn(),
  }),
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  connectionApi: {
    list: (params?: { type?: string; status?: string }) => mockList(params),
    listRequests: jest.fn().mockResolvedValue([]),
    updateRequestPermissions: jest.fn(),
    get: jest.fn(),
    createRequest: jest.fn(),
    getRequest: jest.fn(),
    lookup: jest.fn(),
    regenerateRequest: jest.fn(),
    revokeRequest: jest.fn(),
    acceptRequest: jest.fn(),
    rejectRequest: jest.fn(),
    updatePermissions: jest.fn(),
    revoke: jest.fn(),
  },
  careTasksApi: {
    list: (params?: any) => mockCareTasksList(params),
    get: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    assign: jest.fn(),
    complete: jest.fn(),
    cancel: jest.fn(),
    confirm: jest.fn(),
  },
}));

function connection(overrides: Partial<Connection> = {}): Connection {
  return {
    id: "conn-1",
    requester_person_id: "p-1",
    acceptor_account_id: "a-2",
    acceptor_person_id: "p-2",
    target_person_id: "p-3",
    connection_type: "caregiver",
    counterparty_display_name: "علی محمدی",
    permissions: ["VIEW_MEDICATIONS", "VIEW_REMINDERS"],
    status: "active",
    created_at: "2026-08-01T10:00:00Z",
    revoked_at: null,
    ...overrides,
  };
}

function listResponse(items: Connection[]): ConnectionListResponse {
  return { items, page: 1, limit: 20, total: items.length, total_pages: 1 };
}

function renderHome() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <CareNetworkHomeScreen />
    </QueryClientProvider>,
  );
}

function signIn(role: "patient" | "caregiver") {
  useAccountStore.setState({
    accountInfo: {
      userId: role === "patient" ? "u-1" : "u-2",
      email: role === "patient" ? "sara@example.com" : "max@example.com",
      role,
    },
    selfPatient:
      role === "patient"
        ? ({
            patient_id: "pat-1",
            first_name: "سارا",
            last_name: "احمدی",
            national_id: "0012345678",
            birth_date: "1990-01-01",
            gender: "female",
            profile_picture_url: null,
            created_at: "2026-01-01T00:00:00Z",
            updated_at: "2026-01-01T00:00:00Z",
          } as any)
        : null,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  signIn("patient");
  useCompanionCustomizationStore.getState().clearCustomizations();
  mockCareTasksList.mockResolvedValue({
    items: [],
    total: 0,
    page: 1,
    limit: 100,
  });
});

describe("CareNetworkHomeScreen", () => {
  it("renders the connected relationships in the circular carousel and displays custom aliases when set", async () => {
    useCompanionCustomizationStore.getState().setCustomization("conn-1", {
      alias: "مادر جان",
    });

    mockList.mockResolvedValue(
      listResponse([
        connection({ id: "conn-1", counterparty_display_name: "فاطمه رضایی", status: "active" }),
        connection({ id: "conn-2", counterparty_display_name: "علی محمدی", status: "active" }),
      ]),
    );
    renderHome();

    // Custom alias displayed instead of real name for conn-1, real name for conn-2
    await waitFor(() => expect(screen.getByText("مادر جان")).toBeTruthy());
    expect(screen.getByText("علی محمدی")).toBeTruthy();
    expect(screen.getByText("افزودن")).toBeTruthy();
  });

  it("empty state speaks to the role and offers the path forward", async () => {
    mockList.mockResolvedValue(listResponse([]));
    renderHome();

    await waitFor(() => expect(screen.getByText("هنوز ارتباطی ندارید")).toBeTruthy());
    expect(screen.getByText("برای شروع، یک مراقب اضافه کنید.")).toBeTruthy();
  });

  it("a failed list is an error, never a fake empty — with retry", async () => {
    mockList.mockRejectedValue(new Error("down"));
    renderHome();

    await waitFor(() => expect(screen.getByText("خطا در بارگذاری ارتباط‌ها")).toBeTruthy());
    expect(screen.queryByText("هنوز ارتباطی ندارید")).toBeNull();

    mockList.mockResolvedValue(listResponse([connection()]));
    fireEvent.press(screen.getByText("تلاش مجدد"));
    await waitFor(() => expect(screen.getByText("علی محمدی")).toBeTruthy());
  });

  it("a patient can create a caregiver request, and reach the companion door", async () => {
    mockList.mockResolvedValue(listResponse([]));
    renderHome();
    await waitFor(() => expect(screen.getByText("دعوت از دیگران")).toBeTruthy());

    fireEvent.press(screen.getByText("دعوت از دیگران"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Permissions);

    fireEvent.press(screen.getByText("از دیگران مراقبت کن"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.Companion, {
      screen: Routes.Companion.People,
    });
  });

  it("a caregiver's primary path is entering the patient's code", async () => {
    signIn("caregiver");
    mockList.mockResolvedValue(listResponse([]));
    renderHome();
    await waitFor(() => expect(screen.getByText("اتصال به بیمار")).toBeTruthy());

    fireEvent.press(screen.getByText("اتصال به بیمار"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.EnterCode);
    expect(screen.queryByText("دعوت از دیگران")).toBeNull();
  });

  it("tapping a connection opens its detail", async () => {
    mockList.mockResolvedValue(listResponse([connection()]));
    renderHome();

    await waitFor(() => expect(screen.getByText("علی محمدی")).toBeTruthy());
    fireEvent.press(screen.getByText("علی محمدی"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Detail, {
      connectionId: "conn-1",
    });
  });

  it("renders 4-metric single horizontal row with emoji for zero values and action text buttons", async () => {
    mockList.mockResolvedValue(
      listResponse([
        connection({ id: "c-1", status: "active" }),
      ]),
    );
    mockCareTasksList.mockResolvedValue({
      items: [
        {
          id: "t-1",
          patient_id: "pat-1",
          title: "خرید انسولین",
          status: "pending",
          priority: "high",
          assigned_to_user_id: "u-2",
        },
      ],
      total: 1,
      page: 1,
      limit: 100,
    });

    renderHome();

    await waitFor(() => expect(screen.getByText("همراهان فعال")).toBeTruthy());
    expect(screen.getByText("دعوت‌های در انتظار")).toBeTruthy();
    expect(screen.getByText("نزدیک به انقضا")).toBeTruthy();
    expect(screen.getByText("وظایف فعال")).toBeTruthy();

    // Check smiling emoji for zero pending/near-expiry
    expect(screen.getAllByText("😊").length).toBeGreaterThanOrEqual(2);

    // Check text buttons
    expect(screen.getByText("وظایف")).toBeTruthy();
    expect(screen.getByText("ارسال دعوت")).toBeTruthy();

    fireEvent.press(screen.getByText("وظایف"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Tasks);
  });

  it("only surfaces Invitations & Requests section when actionable requests exist", async () => {
    // Normal steady state (all active, no pending/expiring): section is hidden
    mockList.mockResolvedValue(
      listResponse([
        connection({ id: "c-active", status: "active" }),
      ]),
    );

    renderHome();
    await waitFor(() => expect(screen.getByText("همراهان فعال")).toBeTruthy());
    expect(screen.queryByText("دعوت‌ها و درخواست‌های نیازمند اقدام")).toBeNull();

    // When an actionable pending request exists, section surfaces
    mockList.mockResolvedValue(
      listResponse([
        connection({ id: "c-active", status: "active" }),
        connection({ id: "c-pending", counterparty_display_name: "مراقب معوق", status: "pending" }),
      ]),
    );

    renderHome();
    await waitFor(() =>
      expect(screen.getByText("دعوت‌ها و درخواست‌های نیازمند اقدام")).toBeTruthy(),
    );
    expect(screen.getAllByText("مراقب معوق").length).toBeGreaterThan(0);
  });

  it("renders network health dynamic banner with action button when issues exist, and navigates", async () => {
    mockList.mockResolvedValue(
      listResponse([
        connection({
          id: "c-1",
          status: "active",
        }),
      ]),
    );
    mockCareTasksList.mockResolvedValue({
      items: [
        {
          id: "t-unassigned",
          patient_id: "pat-1",
          title: "اندازه‌گیری قند ناشتا",
          status: "pending",
          priority: "urgent",
          assigned_to_user_id: "",
        },
      ],
      total: 1,
      page: 1,
      limit: 100,
    });

    renderHome();

    await waitFor(() =>
      expect(screen.getByText(/وظیفه بدون مسئول مشخص/)).toBeTruthy(),
    );
    expect(screen.getByText("تخصیص وظیفه")).toBeTruthy();

    fireEvent.press(screen.getByText("تخصیص وظیفه"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Tasks);
  });

  it("renders network health dynamic banner for expiring access and navigates to detail", async () => {
    mockList.mockResolvedValue(
      listResponse([
        connection({
          id: "c-expiring",
          status: "active",
          expires_at: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
        }),
      ]),
    );
    mockCareTasksList.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 100,
    });

    renderHome();

    await waitFor(() =>
      expect(screen.getByText(/دسترسی رو به پایان/)).toBeTruthy(),
    );
    expect(screen.getByText("تمدید دسترسی")).toBeTruthy();

    fireEvent.press(screen.getByText("تمدید دسترسی"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Detail, {
      connectionId: "c-expiring",
    });
  });

  it("renders green steady-state health banner when all tasks and connections are optimal", async () => {
    mockList.mockResolvedValue(
      listResponse([
        connection({ id: "c-healthy", status: "active", expires_at: null }),
      ]),
    );
    mockCareTasksList.mockResolvedValue({
      items: [
        {
          id: "t-assigned",
          patient_id: "pat-1",
          title: "مصرف دارو",
          status: "pending",
          assigned_to_user_id: "u-2",
        },
      ],
      total: 1,
      page: 1,
      limit: 100,
    });

    renderHome();

    await waitFor(() =>
      expect(screen.getByText("شبکه مراقبت شما کاملاً فعال و منظم است")).toBeTruthy(),
    );
  });

  it("navigates to ManageRequests screen when tapping action row", async () => {
    mockList.mockResolvedValue(
      listResponse([
        connection({ id: "c-healthy", status: "active", expires_at: null }),
      ]),
    );
    renderHome();

    await waitFor(() =>
      expect(screen.getByText("مدیریت دعوت‌ها و کدها")).toBeTruthy(),
    );

    fireEvent.press(screen.getByText("مدیریت دعوت‌ها و کدها"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.ManageRequests);
  });
});
