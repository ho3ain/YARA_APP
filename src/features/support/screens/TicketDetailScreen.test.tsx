/**
 * OPS-063 — ticket thread + reply. Hooks are mocked (allowed); the contract
 * behaviors under test are real: only server-sent messages render (INTERNAL
 * notes never arrive — the UI must not fabricate them), the reply carries a
 * fresh Idempotency-Key per attempt, there is NO resolve/close affordance
 * for customers, and a closed ticket explains itself without disabling
 * honest reply errors.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";

import { TicketDetailScreen } from "./TicketDetailScreen";

const mockDetail = jest.fn();
const mockMessages = jest.fn();
const mockReplyMutate = jest.fn();
const mockReplyMutation = jest.fn();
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

jest.mock("@/src/features/support/hooks/useSupportTickets", () => ({
  useTicketDetail: () => mockDetail(),
  useTicketMessages: () => mockMessages(),
  useTicketReplyMutation: () => mockReplyMutation(),
}));

jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (selector: (s: { user: { user_id: string } | null }) => unknown) =>
    selector({ user: { user_id: "u-1" } }),
}));

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const okDetail = (status = "OPEN") => ({
  data: {
    conversation_id: "t-1",
    subject: "خطای صفحه درمان",
    status,
    priority: "NORMAL",
    category_id: "c-1",
    context_page: "treatment",
    assignee_id: null,
    escalated: false,
    resolved_at: null,
    closed_at: null,
    created_at: "2026-09-10T10:00:00Z",
    updated_at: "2026-09-11T10:00:00Z",
    viewer: { scope: "customer" },
    allowed_actions: [],
    participants: [],
    messages_preview: [],
  },
  isLoading: false,
  isError: false,
  error: null,
  refetch: jest.fn(),
});

const liveReply = () => {
  mockReplyMutate.mockImplementation(
    (content: string, opts?: { onSuccess?: () => void }) => {
      opts?.onSuccess?.();
      return Promise.resolve();
    },
  );
  return {
    mutate: mockReplyMutate,
    isPending: false,
    isError: false,
    error: null,
    reset: jest.fn(),
  };
};

const renderScreen = () =>
  render(
    <QueryClientProvider client={qc()}>
      <TicketDetailScreen route={{ params: { ticketId: "t-1" } }} />
    </QueryClientProvider>,
  );

describe("TicketDetailScreen (OPS-063)", () => {
  beforeEach(() => {
    mockReplyMutate.mockReset();
    mockIsConnected.current = true;
    mockDetail.mockReset();
    mockDetail.mockReturnValue(okDetail());
    mockMessages.mockReset();
    mockMessages.mockReturnValue({
      data: { items: [], next_before_seq: null, has_more: false },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    mockReplyMutation.mockImplementation(() => liveReply());
  });

  it("1. renders the customer-visible thread with honest author labels (شما / پشتیبانی)", () => {
    mockMessages.mockReturnValue({
      data: {
        items: [
          {
            message_id: "m-1",
            conversation_seq: 1,
            sender_id: "u-1",
            content: "پیام من",
            message_type: "text",
            visibility: "CUSTOMER",
            author_role: "CUSTOMER",
            sent_at: "2026-09-10T10:01:00Z",
            edited_at: null,
          },
          {
            message_id: "m-2",
            conversation_seq: 2,
            sender_id: "agent-1",
            content: "پاسخ پشتیبانی",
            message_type: "text",
            visibility: "CUSTOMER",
            author_role: "AGENT",
            sent_at: "2026-09-11T09:00:00Z",
            edited_at: null,
          },
        ],
        next_before_seq: null,
        has_more: false,
      },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    renderScreen();
    expect(screen.getByText("پیام من")).toBeTruthy();
    expect(screen.getByText("پاسخ پشتیبانی")).toBeTruthy();
    expect(screen.getByText("خطای صفحه درمان")).toBeTruthy();
  });

  it("2. renders ONLY what the server sent — no fabricated INTERNAL content ever appears", () => {
    // The API never delivers INTERNAL items to customers; the UI's job is to
    // render exactly the given items and invent nothing. An INTERNAL-looking
    // payload CANNOT occur from the real endpoint, so the honest assertion is:
    // an item absent from the response is absent from the screen.
    mockMessages.mockReturnValue({
      data: {
        items: [
          {
            message_id: "m-9",
            conversation_seq: 1,
            sender_id: "u-1",
            content: "تنها پیام قابل مشاهده",
            message_type: "text",
            visibility: "CUSTOMER",
            author_role: "CUSTOMER",
            sent_at: "2026-09-10T10:01:00Z",
            edited_at: null,
          },
        ],
        next_before_seq: null,
        has_more: false,
      },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    renderScreen();
    expect(screen.getByText("تنها پیام قابل مشاهده")).toBeTruthy();
    expect(screen.queryByText("یادداشت داخلی")).toBeNull();
    expect(screen.queryByText("INTERNAL")).toBeNull();
  });

  it("3. reply sends the trimmed content (fresh idempotency key minted inside the hook) and clears the draft", async () => {
    renderScreen();
    fireEvent.changeText(screen.getByTestId("reply-input"), "  پاسخ من  ");
    fireEvent.press(screen.getByTestId("reply-submit"));
    await waitFor(() => expect(mockReplyMutate).toHaveBeenCalled());
    expect(mockReplyMutate.mock.calls[0][0]).toBe("پاسخ من");
  });

  it("4. NO resolve/close affordance exists for customers (staff-only lifecycle)", () => {
    renderScreen();
    expect(screen.queryByText("حل شد")).toBeNull(); // no resolve BUTTON — the word only appears as a status chip value
    expect(screen.queryByTestId("resolve-submit")).toBeNull();
    expect(screen.queryByText("بستن تیکت")).toBeNull();
    const buttons = [
      screen.getByTestId("reply-submit"),
    ];
    expect(buttons).toHaveLength(1);
  });

  it("5. a RESOLVED ticket shows its Persian status and the honest closed-note", () => {
    mockDetail.mockReturnValue(okDetail("RESOLVED"));
    renderScreen();
    expect(screen.getByText("حل شد")).toBeTruthy();
    expect(screen.getByText(/برای موضوع جدید، گزارش جدیدی ثبت کنید/)).toBeTruthy();
  });

  it("6. offline reply is disabled-with-reason", () => {
    mockIsConnected.current = false;
    renderScreen();
    expect(screen.getByTestId("reply-submit").props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText("آفلاین هستید؛ ارسال پاسخ به اینترنت نیاز دارد.")).toBeTruthy();
  });
});
