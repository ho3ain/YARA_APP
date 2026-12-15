/**
 * The creator's side of a pending request — the code + QR transports and the
 * REAL request lifecycle.
 *
 * Pinned: copy code capability with feedback, share sheet with structured Persian
 * message, status surfaces read straight from GET /connection-requests/{id}
 * (accepted / rejected / revoked), destructive confirms keep the canonical Alert,
 * and mutations report classified Persian failures.
 */

import React from "react";
import { Alert, Share } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { SalamatError } from "@/src/lib/api/errors";

import { ConnectionCodeScreen } from "./ConnectionCodeScreen";

const mockGetRequest = jest.fn();
const mockRegenerate = jest.fn();
const mockRevoke = jest.fn();
const mockShare = jest.fn();
const mockReplace = jest.fn();
const mockPopToTop = jest.fn();
const mockRefNavigate = jest.fn();

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: (...args: unknown[]) => mockRefNavigate(...args),
  }),
  useNavigation: () => ({
    replace: (...args: unknown[]) => mockReplace(...args),
    goBack: jest.fn(),
    popToTop: () => mockPopToTop(),
  }),
  useRoute: () => ({
    params: {
      connectionRequestId: "req-5",
      code: "482913",
      qrRef: "cXItcmVm",
      expiresAt: new Date(Date.now() + 9 * 60 * 1000).toISOString(),
    },
  }),
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  connectionApi: {
    getRequest: (id: string) => mockGetRequest(id),
    regenerateRequest: (id: string) => mockRegenerate(id),
    revokeRequest: (id: string) => mockRevoke(id),
    list: jest.fn(),
    get: jest.fn(),
    lookup: jest.fn(),
    createRequest: jest.fn(),
    acceptRequest: jest.fn(),
    rejectRequest: jest.fn(),
    updatePermissions: jest.fn(),
    revoke: jest.fn(),
  },
}));

let mockTheme = lightTheme;

const PENDING = {
  id: "req-5",
  connection_type: "caregiver",
  target_type: "patient",
  requested_permissions: ["VIEW_MEDICATIONS"],
  code: "482913",
  qr_ref: "cXItcmVm",
  expires_at: new Date(Date.now() + 9 * 60 * 1000).toISOString(),
  status: "pending",
  created_at: new Date().toISOString(),
};

function renderScreen() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ConnectionCodeScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGetRequest.mockResolvedValue(PENDING);
  mockShare.mockResolvedValue({ action: "sharedAction" });
  jest.spyOn(Share, "share").mockImplementation(mockShare);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("ConnectionCodeScreen", () => {
  it("shows the code, the QR transport, and the truthful pending state", async () => {
    renderScreen();

    // The code renders digit-by-digit (CodeDisplay boxes).
    "482913".split("").forEach((d) => expect(screen.getByText(d)).toBeTruthy());
    expect(screen.getByText(/در انتظار تأیید/)).toBeTruthy();
    expect(screen.getByText("راهنمای اتصال برای فرد دعوت‌شده")).toBeTruthy();
    await waitFor(() => expect(mockGetRequest).toHaveBeenCalledWith("req-5"));
  });

  it("copying code triggers copy feedback", async () => {
    renderScreen();

    const copyBtn = screen.getByText("کپی کد ۶ رقمی");
    expect(copyBtn).toBeTruthy();

    fireEvent.press(copyBtn);
    await waitFor(() => expect(screen.getByText(/کد کپی شد/)).toBeTruthy());
  });

  it("sharing hands the REAL code and guide to the OS share sheet", async () => {
    renderScreen();

    fireEvent.press(screen.getByText("اشتراک‌گذاری کد و دعوت‌نامه"));
    await waitFor(() => expect(mockShare).toHaveBeenCalled());
    expect(mockShare.mock.calls[0][0].message).toContain("482913");
    expect(mockShare.mock.calls[0][0].message).toContain("راهنمای گام‌به‌گام اتصال");
  });

  it("an accepted request is a calm, truthful success — never a fake one", async () => {
    mockGetRequest.mockResolvedValue({ ...PENDING, status: "accepted" });
    renderScreen();

    await waitFor(() => expect(screen.getByText("اتصال انجام شد")).toBeTruthy());
    expect(screen.getByText(/درخواست شما پذیرفته شد و اتصال فعال است/)).toBeTruthy();
    "482913".split("").forEach((d) => expect(screen.queryByText(d)).toBeNull());

    fireEvent.press(screen.getByText("مشاهده ارتباط‌ها"));
    expect(mockPopToTop).toHaveBeenCalled();
  });

  it("a rejected request is named as such, with the way back", async () => {
    mockGetRequest.mockResolvedValue({ ...PENDING, status: "rejected" });
    renderScreen();

    await waitFor(() => expect(screen.getByText("این درخواست رد شده است.")).toBeTruthy());
    expect(screen.getByText("بازگشت به ارتباط‌ها")).toBeTruthy();
  });

  it("regenerating asks first, then swaps in the new request's real code", async () => {
    mockRegenerate.mockResolvedValue({
      ...PENDING,
      id: "req-6",
      code: "771200",
      qr_ref: "bmV3",
    });
    jest.spyOn(Alert, "alert").mockImplementation((title, _msg, buttons) => {
      if (title === "بازسازی کد") {
        const confirm = buttons?.find((b) => b.text === "بازسازی");
        confirm?.onPress?.();
      }
    });
    renderScreen();

    fireEvent.press(screen.getByText("بازسازی کد"));
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    expect(mockReplace.mock.calls[0][1].code).toBe("771200");
  });

  it("a failed regenerate is classified Persian, never raw server text", async () => {
    mockRegenerate.mockRejectedValue(new SalamatError("RATE_LIMITED", "slow down", 429));
    jest.spyOn(Alert, "alert").mockImplementation((title, _msg, buttons) => {
      if (title === "بازسازی کد") {
        buttons?.find((b) => b.text === "بازسازی")?.onPress?.();
      }
    });
    renderScreen();

    fireEvent.press(screen.getByText("بازسازی کد"));
    await waitFor(() =>
      expect(screen.getByText("تعداد تلاش‌ها زیاد است. لطفاً کمی صبر کنید.")).toBeTruthy(),
    );
  });

  it("cancelling the request revokes it for real and returns to the list", async () => {
    mockRevoke.mockResolvedValue({ message: "ok" });
    jest.spyOn(Alert, "alert").mockImplementation((title, _msg, buttons) => {
      if (title === "لغو درخواست") {
        buttons?.find((b) => b.text === "لغو درخواست")?.onPress?.();
      }
    });
    renderScreen();

    fireEvent.press(screen.getByText("لغو درخواست"));
    await waitFor(() => expect(mockRevoke).toHaveBeenCalledWith("req-5"));
    await waitFor(() => expect(mockPopToTop).toHaveBeenCalled());
  });
});
