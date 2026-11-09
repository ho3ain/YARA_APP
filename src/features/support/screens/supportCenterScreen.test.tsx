/**
 * The full Help & Connection Center (behind the premium hub).
 *
 * Pinned: the three groups are semantically distinct (connections gateway /
 * help search / direct support), search is real and Persian-tolerant with
 * complete states, connection cards route into the CANONICAL Care Network
 * (never a second engine) with contract-real states only, offline actions are
 * disabled-with-reason instead of Alerts, and a failed channel hand-off gets
 * an actionable fallback instead of a dead-end Alert.
 */

import React from "react";
import { Alert } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";

import { SupportCenterScreen } from "./SupportCenterScreen";
import type {
  Connection,
  ConnectionListResponse,
} from "@/src/features/connection/types/connection.types";

const mockList = jest.fn();
const mockFaqList = jest.fn();
const mockOpenURL = jest.fn();
const mockRefNavigate = jest.fn();
let mockIsConnected = { current: true };

// SupportScreen → useRecentSearches → AsyncStorage (native module) — the
// standard test stub, same as the toast/theme pattern.
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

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

jest.mock("@/src/lib/api/endpoints/content", () => ({
  contentApi: {
    listArticles: (params?: { q?: string; page?: number; limit?: number }) =>
      mockFaqList(params),
  },
}));

// The FAQ hook keys its cache on the session user (authStore, the same source
// useContentQueries uses) — never on the profile-identity store.
jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (
    selector: (state: { user: { user_id: string } | null }) => unknown,
  ) => selector({ user: { user_id: "u-1" } }),
}));

// OPS-063 — the tickets gateway hook runs a REAL query in this screen; the
// network-layer tests belong to the tickets suite, so here it is pinned to a
// neutral read (no assertion of this file is weakened — it only keeps the
// gateway's React Query tree offline).
jest.mock("@/src/features/support/hooks/useSupportTickets", () => ({
  useMyTickets: () => ({
    data: undefined,
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
}));

// The consultation gateway reads REAL entitlements through its own hook;
// this suite owns the Support center's structure, so the hook is pinned to a
// neutral read here (the consultation suite tests the hook's contract).
jest.mock("@/src/features/consultation/hooks", () => ({
  useConsultationEntitlements: () => ({
    data: undefined,
    isError: false,
    isLoading: false,
    refetch: jest.fn(),
  }),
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

function faqArticle(overrides: Record<string, unknown> = {}) {
  return {
    id: "a-1",
    slug: "reset-password",
    title: "چطور رمزم را بازیابی کنم؟",
    summary: "از صفحهٔ ورود، «رمز را فراموش کرده‌ام» را انتخاب کنید.",
    cover_url: null,
    language: "fa",
    reading_minutes: 2,
    published_at: "2026-08-01T00:00:00Z",
    topic: { id: "t-1", name: "حساب کاربری", slug: "account" },
    ...overrides,
  };
}

function faqPage(items: ReturnType<typeof faqArticle>[]) {
  return { items, page: 1, limit: 20, total: items.length, has_more: false };
}

function renderScreen() {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, staleTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });
  return render(
    <QueryClientProvider client={qc}>
      <SupportCenterScreen />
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
  mockFaqList.mockResolvedValue(faqPage([faqArticle()]));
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

  it("no consultation gateway lives here — the hub owns the entry now", () => {
    renderScreen();

    expect(screen.queryByTestId("consultation-gateway-card")).toBeNull();
    expect(screen.queryByTestId("consultation-gateway-cta")).toBeNull();
    expect(screen.queryByText("مشاوره و خدمات")).toBeNull();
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
    await waitFor(() =>
      expect(screen.getByText("مراقب و خانواده")).toBeTruthy(),
    );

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
    const button = screen.getByRole("button", {
      name: "ایجاد کد اتصال — مراقب و خانواده",
    });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    expect(mockRefNavigate).not.toHaveBeenCalled();
  });
});

describe("SupportScreen — search & help (OPS-050: server-backed FAQ)", () => {
  it("search asks the REAL endpoint with the DTO's exact `q` and renders its answers", async () => {
    mockFaqList.mockImplementation((params?: { q?: string }) =>
      params?.q
        ? Promise.resolve(
            faqPage([
              faqArticle({
                id: "a-9",
                title: "بازیابی رمز عبور",
                summary: "از صفحهٔ ورود شروع کنید.",
              }),
            ]),
          )
        : Promise.resolve(faqPage([faqArticle()])),
    );
    renderScreen();
    fireEvent.changeText(screen.getByLabelText("جستجو در راهنما"), "رمز");

    await waitFor(() =>
      expect(mockFaqList).toHaveBeenCalledWith({
        q: "رمز",
        page: 1,
        limit: 20,
      }),
    );
    await waitFor(() => expect(screen.getByText("۱ نتیجه")).toBeTruthy());
    fireEvent.press(screen.getByText("بازیابی رمز عبور"));
    expect(screen.getByText("از صفحهٔ ورود شروع کنید.")).toBeTruthy();
    // no local corpus scan happened: every render path goes through the API
    expect(mockFaqList).toHaveBeenCalledTimes(2); // initial browse + debounced search
  });

  it("keeps the loading state honest while the request is in flight", async () => {
    mockFaqList.mockReturnValue(new Promise(() => {}));
    renderScreen();

    expect(screen.queryByText("موضوعات پرکاربرد")).toBeNull();
  });

  it("renders «FAQ در دسترس نیست» on failure — never empty, and retry re-asks", async () => {
    mockFaqList.mockRejectedValueOnce(new Error("network down"));
    renderScreen();

    expect(await screen.findByText("FAQ در دسترس نیست")).toBeTruthy();
    expect(screen.queryByText("موضوعات پرکاربرد")).toBeNull();

    mockFaqList.mockResolvedValue(faqPage([faqArticle()]));
    fireEvent.press(screen.getByText("تلاش مجدد"));
    await waitFor(() =>
      expect(screen.getByText("موضوعات پرکاربرد")).toBeTruthy(),
    );
  });

  it("no results is never a dead end — and is clearly EMPTY, not failed", async () => {
    mockFaqList.mockResolvedValue(faqPage([]));
    renderScreen();
    fireEvent.changeText(screen.getByLabelText("جستجو در راهنما"), "ناسا");

    await waitFor(() =>
      expect(mockFaqList).toHaveBeenLastCalledWith({
        q: "ناسا",
        page: 1,
        limit: 20,
      }),
    );
    await waitFor(() =>
      expect(screen.getByText("نتیجه‌ای پیدا نکردیم")).toBeTruthy(),
    );
  });

  it("browse shows the server's list; the old bundled corpus and topic actions are gone", async () => {
    renderScreen();

    await waitFor(() =>
      expect(screen.getByText("موضوعات پرکاربرد")).toBeTruthy(),
    );
    expect(screen.getByText("چطور رمزم را بازیابی کنم؟")).toBeTruthy();
    // no fabricated per-topic destinations — the FAQ contract carries none
    expect(screen.queryByText("مشاهدهٔ داده‌های من")).toBeNull();
  });

  it("cancel returns to browsing the server list", async () => {
    renderScreen();
    await waitFor(() =>
      expect(screen.getByText("موضوعات پرکاربرد")).toBeTruthy(),
    );

    fireEvent.changeText(screen.getByLabelText("جستجو در راهنما"), "استریک");
    await waitFor(() =>
      expect(mockFaqList).toHaveBeenLastCalledWith({
        q: "استریک",
        page: 1,
        limit: 20,
      }),
    );
    fireEvent.press(screen.getByText("انصراف"));
    await waitFor(() =>
      expect(screen.getByText("موضوعات پرکاربرد")).toBeTruthy(),
    );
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
      expect(
        screen.getByText(/هیچ کانال تماس مستقیمی پیکربندی نشده است/),
      ).toBeTruthy(),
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
    expect(
      screen.getByText(/می‌توانید این مقدار را انتخاب و کپی کنید/),
    ).toBeTruthy();
    expect(screen.getByText("mailto:support@salamat.app")).toBeTruthy();
    expect(Alert.alert).not.toHaveBeenCalled();
    delete process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
  });
});
