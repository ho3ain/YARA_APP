/**
 * OPS-063 — «تیکت‌های من» screen. Data hooks are mocked (allowed); the
 * contract behaviors under test are real: Persian status vocabulary, the
 * four honest states, own-scope navigation params, and offline
 * disabled-with-reason.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";

import { TicketsScreen } from "./TicketsScreen";

const mockTickets = jest.fn();
const mockNavigate = jest.fn();
let mockIsConnected = { current: true };
let mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({
    isConnected: mockIsConnected.current,
    isInternetReachable: mockIsConnected.current,
  }),
}));

jest.mock("@/src/navigation/navigationRef", () => ({
  navigationRef: { navigate: (...args: unknown[]) => mockNavigate(...args) },
}));

jest.mock("@/src/features/support/hooks/useSupportTickets", () => ({
  useMyTickets: () => mockTickets(),
  useSupportCategories: () => ({ data: undefined, isLoading: false }),
}));

jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (selector: (s: { user: { user_id: string } | null }) => unknown) =>
    selector({ user: { user_id: "u-1" } }),
}));

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const renderScreen = () =>
  render(
    <QueryClientProvider client={qc()}>
      <TicketsScreen />
    </QueryClientProvider>,
  );

describe("TicketsScreen (OPS-063)", () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    mockIsConnected.current = true;
  });

  it("1. loading state is honest («در حال دریافت تیکت‌ها...»)", () => {
    mockTickets.mockReturnValue({ data: undefined, isLoading: true, isError: false, refetch: jest.fn() });
    renderScreen();
    expect(screen.getByText("در حال دریافت تیکت‌ها...")).toBeTruthy();
  });

  it("2. rows render the real subject with the Persian status chip («حل شد» for RESOLVED)", () => {
    mockTickets.mockReturnValue({
      data: {
        total: 1,
        page: 1,
        limit: 50,
        items: [
          {
            conversation_id: "t-1",
            subject: "خطای صفحه درمان",
            status: "RESOLVED",
            priority: "NORMAL",
            category_id: "c-1",
            assignee_id: null,
            escalated: false,
            created_at: "2026-09-10T10:00:00Z",
            updated_at: "2026-09-11T10:00:00Z",
          },
        ],
      },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    renderScreen();
    expect(screen.getByText("خطای صفحه درمان")).toBeTruthy();
    expect(screen.getByText("حل شد")).toBeTruthy();
  });

  it("3. empty state never fabricates tickets", () => {
    mockTickets.mockReturnValue({
      data: { total: 0, page: 1, limit: 50, items: [] },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    renderScreen();
    expect(screen.getByText("هنوز تیکتی ندارید")).toBeTruthy();
  });

  it("4. a failed read is an error state with retry — never collapsed into empty", () => {
    mockTickets.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: jest.fn(),
    });
    renderScreen();
    expect(screen.getByText("دریافت تیکت‌ها ناموفق بود")).toBeTruthy();
    expect(screen.getByText("تلاش مجدد")).toBeTruthy();
  });

  it("5. tapping a row navigates to THAT ticket's detail (own scope only)", () => {
    mockTickets.mockReturnValue({
      data: {
        total: 1,
        page: 1,
        limit: 50,
        items: [
          {
            conversation_id: "t-42",
            subject: "تیکت من",
            status: "NEW",
            priority: "NORMAL",
            category_id: "c-1",
            assignee_id: null,
            escalated: false,
            created_at: "2026-09-10T10:00:00Z",
            updated_at: "2026-09-10T10:00:00Z",
          },
        ],
      },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    renderScreen();
    fireEvent.press(screen.getByLabelText("تیکت: تیکت من"));
    expect(mockNavigate).toHaveBeenCalledWith("Support.TicketDetail", {
      ticketId: "t-42",
    });
  });

  it("6. offline: «گزارش مشکل جدید» is disabled WITH its reason (no dead button, no Alert)", () => {
    mockIsConnected.current = false;
    mockTickets.mockReturnValue({
      data: { total: 0, page: 1, limit: 50, items: [] },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    renderScreen();
    expect(screen.getByText("آفلاین هستید؛ ثبت گزارش جدید به اینترنت نیاز دارد.")).toBeTruthy();
    expect(screen.getByTestId("tickets-create-cta").props.accessibilityState.disabled).toBe(true);
  });
});
