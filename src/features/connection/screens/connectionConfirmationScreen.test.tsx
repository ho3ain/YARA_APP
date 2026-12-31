/**
 * The access-review gate — the one screen where «Connection ≠ authorization»
 * becomes concrete.
 *
 * Pinned: the acceptor reviews exactly the requested accesses (read-only — the
 * accept endpoint takes no body, so editable checkboxes would be a lie), the
 * explicit accept/reject semantics, classified Persian failures, the calm
 * success state landing on the connection list, and the double-action lock.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";
import { SalamatError } from "@/src/lib/api/errors";
import Toast from "react-native-toast-message";

import { ConnectionConfirmationScreen } from "./ConnectionConfirmationScreen";

const mockAccept = jest.fn();
const mockReject = jest.fn();
const mockGoBack = jest.fn();
const mockPopToTop = jest.fn();
const mockRefNavigate = jest.fn();

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: jest.fn() },
  show: jest.fn(),
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: (...args: unknown[]) => mockRefNavigate(...args),
  }),
  useNavigation: () => ({
    goBack: () => mockGoBack(),
    popToTop: () => mockPopToTop(),
  }),
  useRoute: () => ({
    params: { lookupResult: JSON.stringify(LOOKUP_OK) },
  }),
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  connectionApi: {
    acceptRequest: (id: string) => mockAccept(id),
    rejectRequest: (id: string) => mockReject(id),
    list: jest.fn(),
    get: jest.fn(),
    lookup: jest.fn(),
    createRequest: jest.fn(),
    getRequest: jest.fn(),
    regenerateRequest: jest.fn(),
    revokeRequest: jest.fn(),
    updatePermissions: jest.fn(),
    revoke: jest.fn(),
  },
}));

const LOOKUP_OK = {
  connection_request: {
    id: "req-9",
    connection_type: "caregiver",
    target_type: "patient",
    requested_permissions: ["VIEW_MEDICATIONS", "RECEIVE_REMINDERS"],
    expires_at: "2026-09-09T12:00:00Z",
    status: "pending",
  },
  requester_identity: {
    display_name: "مریم رضایی",
    account_type: "caregiver",
  },
};

let mockTheme = lightTheme;

function renderScreen() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ConnectionConfirmationScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("ConnectionConfirmationScreen", () => {
  it("names who is requesting, with which relationship, and reviews the exact accesses", () => {
    renderScreen();

    expect(screen.getByText("مریم رضایی")).toBeTruthy();
    expect(screen.getByText("مراقب می‌خواهد به اطلاعات شما دسترسی داشته باشد.")).toBeTruthy();
    // Exactly the requested accesses — nothing more, nothing editable.
    expect(screen.getByText("دسترسی‌های درخواست‌شده")).toBeTruthy();
    expect(screen.getByText("مشاهده داروها")).toBeTruthy();
    expect(screen.getByText("دریافت یادآورها")).toBeTruthy();
    expect(screen.queryByText("مشاهده اندازه‌گیری‌ها")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("the warning states the real consequence: approving grants exactly these accesses", () => {
    renderScreen();
    expect(
      screen.getByText(/با تأیید، دقیقاً این دسترسی‌ها به مریم رضایی اعطا می‌شود/),
    ).toBeTruthy();
  });

  it("accepting succeeds calmly and lands on the connection list", async () => {
    mockAccept.mockResolvedValue({
      id: "conn-9",
      status: "active",
      permissions: ["VIEW_MEDICATIONS", "VIEW_REMINDERS"],
    });
    renderScreen();

    fireEvent.press(screen.getByText("تأیید اتصال"));

    await waitFor(() => expect(screen.getByText("اتصال انجام شد")).toBeTruthy());
    expect(screen.getByText(/اکنون به مریم رضایی متصل هستید/)).toBeTruthy();

    fireEvent.press(screen.getByText("مشاهده ارتباط‌ها"));
    expect(mockPopToTop).toHaveBeenCalled();
  });

  it("a stale request (already answered) gets its classified Persian line", async () => {
    mockAccept.mockRejectedValue(new SalamatError("CONFLICT", "answered", 409));
    renderScreen();

    fireEvent.press(screen.getByText("تأیید اتصال"));

    await waitFor(() =>
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "error",
          text1: "این درخواست قبلاً پاسخ داده شده است.",
        }),
      ),
    );
    // The failure never masks the review — both actions stay usable.
    expect(screen.getByText("تأیید اتصال")).toBeTruthy();
    expect(screen.getByText("رد کردن")).toBeTruthy();
  });

  it("rejecting refuses the request and goes back", async () => {
    mockReject.mockResolvedValue({ message: "ok" });
    renderScreen();

    fireEvent.press(screen.getByText("رد کردن"));

    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
    expect(mockAccept).not.toHaveBeenCalled();
  });

  it("accept and reject lock each other while either is in flight", async () => {
    let resolveAccept: (v: unknown) => void = () => undefined;
    mockAccept.mockReturnValue(
      new Promise((resolve) => {
        resolveAccept = resolve;
      }),
    );
    renderScreen();

    fireEvent.press(screen.getByText("تأیید اتصال"));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "رد کردن" }).props.accessibilityState).toMatchObject(
        { disabled: true },
      ),
    );

    resolveAccept({ id: "conn-9", status: "active" });
    await waitFor(() => expect(screen.getByText("اتصال انجام شد")).toBeTruthy());
  });

  it("recovers gracefully and shows success if request is already accepted (idempotency)", async () => {
    mockAccept.mockRejectedValue(
      new SalamatError(
        "CONNECTION_REQUEST_ALREADY_ACCEPTED",
        "already accepted",
        410,
      ),
    );
    renderScreen();

    fireEvent.press(screen.getByText("تأیید اتصال"));

    await waitFor(() => expect(screen.getByText("اتصال انجام شد")).toBeTruthy());
  });
});
