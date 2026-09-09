/**
 * The manual code transport.
 *
 * Pinned: validation before the network, the lookup hand-off to the
 * confirmation review, error copy per real API code with the typed code kept
 * (retry never discards the user's input), the canonical connectivity line,
 * the QR crossover, and the double-submit guard.
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";
import { NetworkError, SalamatError } from "@/src/lib/api/errors";

import { EnterConnectionCodeScreen } from "./EnterConnectionCodeScreen";

const mockLookup = jest.fn();
const mockNavigate = jest.fn();
const mockRefNavigate = jest.fn();
const mockReplace = jest.fn();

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
    replace: (...args: unknown[]) => mockReplace(...args),
    goBack: jest.fn(),
  }),
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  connectionApi: {
    lookup: (params: { code?: string; qr_ref?: string }) => mockLookup(params),
    list: jest.fn(),
    get: jest.fn(),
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

const LOOKUP_OK = {
  connection_request: {
    id: "req-1",
    connection_type: "caregiver",
    target_type: "patient",
    requested_permissions: ["VIEW_MEDICATIONS"],
    expires_at: "2026-09-09T12:00:00Z",
    status: "pending",
  },
  requester_identity: {
    display_name: "مریم رضایی",
    account_type: "caregiver",
  },
};

function renderScreen() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <EnterConnectionCodeScreen />
    </QueryClientProvider>,
  );
}

function typeCode(code: string) {
  code.split("").forEach((digit, i) => {
    fireEvent.changeText(screen.getByLabelText(`کد اتصال، رقم ${toPersian(i + 1)} از ۶`), digit);
  });
}

function toPersian(n: number): string {
  return String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("EnterConnectionCodeScreen", () => {
  it("a complete code resolves the request and moves to the identity review", async () => {
    mockLookup.mockResolvedValue(LOOKUP_OK);
    renderScreen();

    fireEvent.press(screen.getByText("بررسی کد"));
    expect(mockLookup).not.toHaveBeenCalled(); // 0 digits ≠ submittable

    typeCode("123456");
    fireEvent.press(screen.getByText("بررسی کد"));

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith(
        Routes.CareNetwork.Confirmation,
        { lookupResult: expect.any(String) },
      ),
    );
  });

  it("an unknown code says so in Persian and keeps the typed code for retry", async () => {
    mockLookup.mockRejectedValue(new SalamatError("NOT_FOUND", "nf", 404));
    renderScreen();

    typeCode("999999");
    fireEvent.press(screen.getByText("بررسی کد"));

    await waitFor(() =>
      expect(screen.getByText("کد نامعتبر است. لطفاً دوباره بررسی کنید.")).toBeTruthy(),
    );
    expect(screen.getByLabelText("کد اتصال، رقم ۱ از ۶").props.value).toBe("9");
  });

  it("connectivity failure gets the canonical line, not a generic error", async () => {
    mockLookup.mockRejectedValue(new NetworkError("offline"));
    renderScreen();

    typeCode("123456");
    fireEvent.press(screen.getByText("بررسی کد"));

    await waitFor(() =>
      expect(
        screen.getByText("اتصال به سرور برقرار نیست — دوباره تلاش کنید"),
      ).toBeTruthy(),
    );
  });

  it("the QR path stays one tap away — transport crossover", () => {
    renderScreen();
    fireEvent.press(screen.getByText("اسکن QR Code"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.CareNetwork.ScanQR);
  });

  it("submission is locked while the lookup is in flight", async () => {
    let resolveLookup: (v: unknown) => void = () => undefined;
    mockLookup.mockReturnValue(
      new Promise((resolve) => {
        resolveLookup = resolve;
      }),
    );
    renderScreen();

    typeCode("123456");
    const submit = screen.getByRole("button", { name: "بررسی کد" });
    fireEvent.press(submit);

    // While in flight the canonical button swaps its label for a spinner and
    // locks: busy + disabled, and the lookup fired exactly once.
    await waitFor(() =>
      expect(submit.props.accessibilityState).toMatchObject({ busy: true, disabled: true }),
    );
    fireEvent.press(submit); // a second tap must not re-submit
    expect(mockLookup).toHaveBeenCalledTimes(1);

    resolveLookup(LOOKUP_OK);
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  });
});
