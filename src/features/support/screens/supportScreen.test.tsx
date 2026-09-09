/**
 * The Help & Connection Center.
 *
 * Pinned: the three groups are semantically distinct (connections gateway /
 * help search / direct support), search is real and Persian-tolerant with
 * complete states, connection cards route into the CANONICAL Care Network
 * (never a second engine) with contract-real states only, offline actions are
 * disabled-with-reason instead of Alerts, and a failed channel hand-off gets
 * an actionable fallback instead of a dead-end Alert.
 */

import React from "react";
import { Alert, Linking } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";

import { SupportScreen } from "./SupportScreen";
import type { Connection, ConnectionListResponse } from "@/src/features/connection/types/connection.types";

const mockList = jest.fn();
const mockOpenURL = jest.fn();
const mockRefNavigate = jest.fn();
let mockIsConnected = { current: true };

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: (...args: unknown[]) => mockRefNavigate(...args),
  }),
  useRoute: () => ({ params: undefined }),
}));

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({
    isConnected: mockIsConnected.current,
    isInternetReachable: mockIsConnected.current,
  }),
}));

jest.mock("react-native/Libraries/Linking/Linking", () => ({
  openURL: (...args: unknown[]) => mockOpenURL(...args),
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  connectionApi: {
    list: (params?: { type?: string; status?: string }) => mockList(params),
    get: jest.fn(),
    lookup: jest.fn(),
    createRequest: jest.fn(),
    getRequest: jest.fn(),
    regenerateRequest: jest.fn(),
    revokeRequest: jest.fn(),
    acceptRequest: jest.fn(),
    rejectRequest: jest.fn(),
    updatePermissions: jest.fn(),
    revoke: jest.fn(),
  },
}));

let mockTheme = lightTheme;

function connection(overrides: Partial<Connection> = {}): Connection {
  return {
    id: "conn-1",
    requester_person_id: "p-1",
    acceptor_account_id: "a-2",
    acceptor_person_id: "p-2",
    target_person_id: "p-3",
    connection_type: "caregiver",
    permissions: ["VIEW_MEDICATIONS"],
    status: "active",
    created_at: "2026-08-01T10:00:00Z",
    revoked_at: null,
    ...overrides,
  };
}

function listResponse(items: Connection[]): ConnectionListResponse {
  return { items, page: 1, limit: 20, total: items.length, total_pages: 1 };
}

function renderScreen() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <SupportScreen />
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
  mockIsConnected = { current: true };
  mockList.mockResolvedValue(listResponse([]));
  signIn("patient");
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  mockOpenURL.mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("SupportScreen — structure", () => {
  it("renders the three distinct groups — search, connections, help, direct support", async () => {
    renderScreen();

    expect(screen.getByText("مرکز کمک و ارتباط")).toBeTruthy();
    expect(screen.getByText("ارتباط‌های شما")).toBeTruthy();
    expect(screen.getByText("راهنما")).toBeTruthy();
    expect(screen.getByText("پشتیبانی مستقیم")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("پزشک")).toBeTruthy());
  });

  it("no redundant Alert is used anywhere — feedback follows the canonical mapping", async () => {
    renderScreen();
    await waitFor(() => expect(screen.getByText("پزشک")).toBeTruthy());
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});

describe("SupportScreen — connection gateway", () => {
  it("a patient sees the three supported scenarios with truthful captions", async () => {
    renderScreen();

    await waitFor(() => expect(screen.getByText("پزشک")).toBeTruthy());
    expect(screen.getByText("داروخانه")).toBeTruthy();
    expect(screen.getByText("مراقب و خانواده")).toBeTruthy();
    expect(
      screen.getByText(/اگر پزشک برای شما کد اتصال فرستاده است/),
    ).toBeTruthy();
    // States not supported by the contract are never claimed.
    expect(screen.queryByText(/در انتظار/)).toBeNull();
  });

  it("an existing connection of a type shows the real connected state", async () => {
    mockList.mockResolvedValue(
      listResponse([connection({ connection_type: "caregiver" })]),
    );
    renderScreen();

    await waitFor(() => expect(screen.getByText("متصل")).toBeTruthy());
    expect(screen.getByText("۱ اتصال فعال")).toBeTruthy();
    expect(screen.getByText("مشاهده")).toBeTruthy();
  });

  it("the caregiver card creates a code; the doctor card enters the doctor's code", async () => {
    renderScreen();
    await waitFor(() => expect(screen.getByText("مراقب و خانواده")).toBeTruthy());

    fireEvent.press(screen.getByText("ایجاد کد اتصال"));
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.CareNetwork, {
      screen: Routes.CareNetwork.Permissions,
    });

    fireEvent.press(
      screen.getByRole("button", { name: "ورود کد اتصال — پزشک" }),
    );
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.CareNetwork, {
      screen: Routes.CareNetwork.EnterCode,
    });
  });

  it("a caregiver account sees the patient-directed flow only", async () => {
    signIn("caregiver");
    renderScreen();

    await waitFor(() => expect(screen.getByText("بیماران")).toBeTruthy());
    expect(screen.queryByText("داروخانه")).toBeNull();
    expect(screen.getByText("ورود کد اتصال")).toBeTruthy();
  });

  it("a connections load failure is an inline ErrorState — help stays usable", async () => {
    mockList.mockRejectedValue(new Error("down"));
    renderScreen();

    await waitFor(() =>
      expect(screen.getByText("فهرست ارتباط‌ها بارگذاری نشد.")).toBeTruthy(),
    );
    // Partial state: the rest of the center is not blocked by one failed query.
    expect(screen.getByText("موضوعات پرکاربرد")).toBeTruthy();

    mockList.mockResolvedValue(listResponse([]));
    fireEvent.press(screen.getByText("تلاش مجدد"));
    await waitFor(() => expect(screen.getByText("پزشک")).toBeTruthy());
  });

  it("offline disables the connection actions with an inline reason — no Alert", async () => {
    mockIsConnected = { current: false };
    renderScreen();

    await waitFor(() =>
      expect(
        screen.getByText("برای ایجاد اتصال، به اینترنت نیاز است."),
      ).toBeTruthy(),
    );
    const button = screen.getByRole("button", { name: "ایجاد کد اتصال — مراقب و خانواده" });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    expect(mockRefNavigate).not.toHaveBeenCalled();
  });
});

describe("SupportScreen — search & help", () => {
  it("search finds a topic by a normalized Persian query and opens its answer", async () => {
    renderScreen();
    const input = screen.getByLabelText("جستجو در راهنما");
    // Arabic yeh/kaf + mixed forms — normalization must fold this onto the
    // topic's question.
    fireEvent.changeText(input, "دارو اضافه كنم");

    await waitFor(() => expect(screen.getByText("۱ نتیجه")).toBeTruthy());
    expect(screen.getByText("چطور یک دارو اضافه کنم؟")).toBeTruthy();

    fireEvent.press(screen.getByText("چطور یک دارو اضافه کنم؟"));
    expect(screen.getByText(/در تب «درمان»/)).toBeTruthy();
  });

  it("a help topic's action routes to the real destination", async () => {
    renderScreen();

    fireEvent.press(screen.getByText("اطلاعات من کجاست و چطور می‌توانم آن‌ها را ببینم یا حذف کنم؟"));
    const action = await screen.findByText("مشاهدهٔ داده‌های من");
    fireEvent.press(action);
    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Settings.Data);
  });

  it("no results is never a dead end", async () => {
    renderScreen();
    fireEvent.changeText(screen.getByLabelText("جستجو در راهنما"), "ناسا");

    await waitFor(() => expect(screen.getByText("نتیجه‌ای پیدا نکردیم")).toBeTruthy());
    expect(screen.getByText(/عبارت دیگری را امتحان کنید/)).toBeTruthy();
  });

  it("cancel returns to browsing", async () => {
    renderScreen();
    const input = screen.getByLabelText("جستجو در راهنما");
    fireEvent.changeText(input, "استریک");
    await waitFor(() => expect(screen.getByText("۱ نتیجه")).toBeTruthy());

    fireEvent.press(screen.getByText("انصراف"));
    await waitFor(() => expect(screen.getByText("موضوعات پرکاربرد")).toBeTruthy());
  });
});

describe("SupportScreen — direct support", () => {
  it("renders only the channels the deployment actually configured", async () => {
    process.env.EXPO_PUBLIC_SUPPORT_EMAIL = "support@salamat.app";
    renderScreen();

    await waitFor(() => expect(screen.getByText("ایمیل")).toBeTruthy());
    expect(screen.queryByText("تلگرام")).toBeNull();
    delete process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
  });

  it("an empty configuration is explained honestly", async () => {
    renderScreen();

    await waitFor(() =>
      expect(screen.getByText(/هیچ کانال تماس مستقیمی پیکربندی نشده است/)).toBeTruthy(),
    );
  });

  it("a failed channel hand-off gets an actionable fallback, not an Alert", async () => {
    mockOpenURL.mockRejectedValue(new Error("cannot open"));
    process.env.EXPO_PUBLIC_SUPPORT_EMAIL = "support@salamat.app";
    renderScreen();

    fireEvent.press(await screen.findByText("ایمیل"));
    await waitFor(() =>
      expect(screen.getByText("ارتباط با پشتیبانی انجام نشد.")).toBeTruthy(),
    );
    expect(screen.getByText(/می‌توانید این مقدار را انتخاب و کپی کنید/)).toBeTruthy();
    expect(screen.getByText("mailto:support@salamat.app")).toBeTruthy();
    expect(Alert.alert).not.toHaveBeenCalled();
    delete process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
  });
});
