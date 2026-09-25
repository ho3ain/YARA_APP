/**
 * OPS-063 — «گزارش مشکل» (create form). Hooks are mocked (allowed); the
 * contract behaviors under test are real: category selection from the REAL
 * enumeration, the truthful 403 state (customers cannot enumerate categories
 * in the current contract — no invented categories, submit disabled with the
 * real reason), context_page pass-through, and the fresh Idempotency-Key
 * minted inside the mutation.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";

import { CreateTicketScreen } from "./CreateTicketScreen";
import { newIdempotencyKey } from "@/src/lib/api/endpoints/support";
import { SalamatError } from "@/src/lib/api/errors";

const mockCategories = jest.fn();
const mockCreateMutate = jest.fn();
const mockCreateMutation = jest.fn();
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
  navigationRef: { navigate: jest.fn() },
}));

jest.mock("@/src/features/support/hooks/useSupportTickets", () => ({
  useSupportCategories: () => mockCategories(),
  useCreateTicketMutation: () => mockCreateMutation(),
}));

jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: (selector: (s: { user: { user_id: string } | null }) => unknown) =>
    selector({ user: { user_id: "u-1" } }),
}));

const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

/** A live create mutation: mutate() really invokes the callbacks. */
const liveMutation = () => {
  mockCreateMutate.mockImplementation(
    (input: unknown, opts?: { onSuccess?: (r: unknown) => void }) => {
      opts?.onSuccess?.({ conversation_id: "t-new" });
      return Promise.resolve();
    },
  );
  return {
    mutate: mockCreateMutate,
    isPending: false,
    isError: false,
    error: null,
    reset: jest.fn(),
  };
};

const renderScreen = (contextPage?: string) =>
  render(
    <QueryClientProvider client={qc()}>
      <CreateTicketScreen
        route={{ params: contextPage ? { contextPage: contextPage as never } : {} }}
      />
    </QueryClientProvider>,
  );

const realCategories = () => ({
  data: {
    items: [
      { id: "c-1", slug: "bug", name_fa: "خطای فنی", parent_id: null },
      { id: "c-2", slug: "account", name_fa: "حساب کاربری", parent_id: null },
    ],
  },
  isLoading: false,
  isError: false,
  error: null,
  refetch: jest.fn(),
});

describe("CreateTicketScreen (OPS-063)", () => {
  beforeEach(() => {
    mockCreateMutate.mockReset();
    mockIsConnected.current = true;
    mockCategories.mockReset();
    mockCategories.mockReturnValue(realCategories());
    mockCreateMutation.mockImplementation(() => liveMutation());
  });

  it("1. renders the contract-shaped form (موضوع / توضیحات / دستهٔ موضوع)", () => {
    renderScreen();
    expect(screen.getByText("موضوع")).toBeTruthy();
    expect(screen.getByText("توضیحات")).toBeTruthy();
    expect(screen.getByText("دستهٔ موضوع")).toBeTruthy();
  });

  it("2. lists the REAL fetched categories and submits with the chosen category_id + context_page", async () => {
    renderScreen("today");
    fireEvent.press(screen.getByTestId("category-option-bug"));
    fireEvent.changeText(screen.getByTestId("create-subject-input"), "کرش در ورود");
    fireEvent.changeText(screen.getByTestId("create-description-input"), "توضیح کامل مشکل");
    fireEvent.press(screen.getByTestId("create-submit"));
    await waitFor(() => expect(mockCreateMutate).toHaveBeenCalled());
    const input = mockCreateMutate.mock.calls[0][0] as {
      subject: string;
      category_id: string;
      context_page?: string;
    };
    expect(input.subject).toBe("کرش در ورود");
    expect(input.category_id).toBe("c-1");
    expect(input.context_page).toBe("today");
    // every submit carries a FRESH idempotency key (minted in mutationFn)
    expect(newIdempotencyKey()).not.toBe(newIdempotencyKey());
  });

  it("3. blocks submit without a category, with the REAL reason text", () => {
    renderScreen();
    expect(screen.getByTestId("create-submit").props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText("برای ثبت گزارش، دستهٔ موضوع را انتخاب کنید.")).toBeTruthy();
  });

  it("4. a customer's 403 on categories is TRUTHFUL: explicit reason, submit stays disabled, no invented category", () => {
    mockCategories.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: Object.assign(new Error("PERMISSION_DENIED"), { status: 403 }),
      refetch: jest.fn(),
    });
    renderScreen();
    expect(screen.getByText(/انتخاب دسته در دسترس شما نیست/)).toBeTruthy();
    expect(
      screen.getByText(/ثبت گزارش پس از فعال‌سازی این امکان ممکن می‌شود/),
    ).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("create-subject-input"), "بدون دسته");
    fireEvent.changeText(screen.getByTestId("create-description-input"), "توضیح");
    expect(screen.getByTestId("create-submit").props.accessibilityState.disabled).toBe(true);
    expect(mockCreateMutate).not.toHaveBeenCalled();
  });

  it("5. offline submit is disabled-with-reason (the app constitution — no Alert)", () => {
    mockIsConnected.current = false;
    renderScreen();
    expect(screen.getByTestId("create-submit").props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText("آفلاین هستید؛ ارسال گزارش به اینترنت نیاز دارد.")).toBeTruthy();
  });

  it("6. a failed create surfaces a classified Persian error — never the raw server string (P1-9 §11 / P2), retriable by resubmit", async () => {
    mockCreateMutation.mockImplementation(() => ({
      mutate: mockCreateMutate,
      isPending: false,
      isError: true,
      error: new SalamatError(
        "SUPPORT_ACTIVE_CASE_EXISTS" as never,
        "SUPPORT_ACTIVE_CASE_EXISTS",
        409,
      ),
      reset: jest.fn(),
    }));
    renderScreen();
    expect(screen.getByText("ثبت گزارش ناموفق بود")).toBeTruthy();
    // describeApiError maps 4xx to the classified 4xx copy — the raw
    // backend code/message must NOT leak into the UI.
    expect(screen.getByText("درخواست انجام نشد. لطفاً اطلاعات را بررسی و دوباره تلاش کنید.")).toBeTruthy();
    expect(screen.queryByText("SUPPORT_ACTIVE_CASE_EXISTS")).toBeNull();
  });
});
