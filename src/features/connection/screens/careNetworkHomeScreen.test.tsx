/**
 * The Care Network home — the «who am I connected to?» list.
 *
 * Pinned here: the list renders the contract's real counterparty names,
 * the three render states behave (loading, error
 * with retry, empty per role), and BOTH roles can reach every transport the
* contract supports: a patient creates a caregiver request *and* can step
 * into the companion space to care for others.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";

import { CareNetworkHomeScreen } from "./CareNetworkHomeScreen";
import type { Connection, ConnectionListResponse } from "../types/connection.types";

const mockList = jest.fn();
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
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  signIn("patient");
});

describe("CareNetworkHomeScreen", () => {
  it("renders the connected relationships with their real access and status", async () => {
    mockList.mockResolvedValue(
      listResponse([
        connection(),
        connection({
          id: "conn-2",
          counterparty_display_name: "مریم رضایی",
          status: "revoked",
          revoked_at: "2026-08-02T10:00:00Z",
          permissions: ["VIEW_MEDICATIONS", "VIEW_REMINDERS", "VIEW_MEASUREMENTS", "EDIT_MEDICATIONS"],
        }),
      ]),
    );
    renderHome();

    // Real counterparty names, access level, expiry and status chips.
    await waitFor(() => expect(screen.getByText("علی محمدی")).toBeTruthy());
    expect(screen.getByText("مریم رضایی")).toBeTruthy();
    expect(screen.getByText("مشاهده داروها، مشاهده یادآورها")).toBeTruthy();
    expect(screen.getByText("فقط مشاهده")).toBeTruthy();
    expect(screen.getByText("بدون انقضا")).toBeTruthy();
    expect(screen.getByText("لغوشده")).toBeTruthy();
    expect(screen.getByText(/دسترسی دیگر/)).toBeTruthy();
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
    await waitFor(() => expect(screen.getByText("افزودن مراقب")).toBeTruthy());

    fireEvent.press(screen.getByText("افزودن مراقب"));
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
    expect(screen.queryByText("افزودن مراقب")).toBeNull();
  });

  it("tapping a connection opens its detail", async () => {
    mockList.mockResolvedValue(listResponse([connection()]));
    renderHome();

    await waitFor(() => expect(screen.getByText("علی محمدی")).toBeTruthy());
    fireEvent.press(screen.getByText("مشاهده داروها، مشاهده یادآورها"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.Detail, {
      connectionId: "conn-1",
    });
  });
});
