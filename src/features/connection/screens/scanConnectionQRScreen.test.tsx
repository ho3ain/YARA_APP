/**
 * The QR transport — camera scan → qr_ref lookup → confirmation, with every
 * failure carrying a way out.
 *
 * The camera component itself is a device concern (expo-camera) — its real
 * behavior is DEVICE VALIDATION REQUIRED. What is pinned here is the screen's
 * contract: payload parsing hand-off, the lookup → confirmation hand-off, the
 * Persian failure lines, and BOTH crossovers (scan-fail → code; camera denial
 * → code).
 */

import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";
import { SalamatError } from "@/src/lib/api/errors";

import { ScanConnectionQRScreen, translateLookupError } from "./ScanConnectionQRScreen";

const mockLookup = jest.fn();
const mockReplace = jest.fn();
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
  }),
}));

let scannerProps: {
  onScanned: (value: string) => void;
  onCancel?: () => void;
  onEnterCode?: () => void;
} | null = null;

jest.mock("../components/QRScannerView", () => ({
  QRScannerView: (props: {
    onScanned: (value: string) => void;
    onCancel?: () => void;
    onEnterCode?: () => void;
  }) => {
    scannerProps = props;
    return null;
  },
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
    id: "req-3",
    connection_type: "caregiver",
    target_type: "patient",
    requested_permissions: ["VIEW_MEDICATIONS"],
    expires_at: "2026-09-09T12:00:00Z",
    status: "pending",
  },
  requester_identity: { display_name: "مریم رضایی", account_type: "caregiver" },
};

let mockTheme = lightTheme;

function renderScreen() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 }, mutations: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ScanConnectionQRScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  scannerProps = null;
});

describe("ScanConnectionQRScreen", () => {
  it("a scanned payload resolves and hands over to the confirmation review", async () => {
    mockLookup.mockResolvedValue(LOOKUP_OK);
    renderScreen();

    await waitFor(() => expect(scannerProps).toBeTruthy());
    fireEvent(screen.getByText("اسکن QR"), "onScanned"); // no-op guard against premature asserts
    scannerProps!.onScanned("cXItcmVm");

    await waitFor(() => expect(mockLookup).toHaveBeenCalledWith({ qr_ref: "cXItcmVm" }));
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith(
        Routes.CareNetwork.Confirmation,
        { lookupResult: expect.any(String) },
      ),
    );
  });

  it("an invalid QR says so in Persian and offers «اسکن دوباره» and the code crossover", async () => {
    mockLookup.mockRejectedValue(new SalamatError("NOT_FOUND", "nf", 404));
    renderScreen();

    await waitFor(() => expect(scannerProps).toBeTruthy());
    scannerProps!.onScanned("not-a-ref");

    await waitFor(() =>
      expect(screen.getByText("این QR معتبر نیست یا منقضی شده.")).toBeTruthy(),
    );
    expect(screen.getByText("اسکن دوباره")).toBeTruthy();
    expect(screen.getByText("ورود با کد")).toBeTruthy();

    // The crossover is the manual transport of the SAME connection intent.
    fireEvent.press(screen.getByText("ورود با کد"));
    expect(mockReplace).toHaveBeenCalledWith(Routes.CareNetwork.EnterCode);
  });

  it("the camera-denial path inside the scanner crosses over to the code", async () => {
    renderScreen();

    await waitFor(() => expect(scannerProps).toBeTruthy());
    expect(scannerProps!.onEnterCode).toBeTruthy();
    scannerProps!.onEnterCode!();
    expect(mockReplace).toHaveBeenCalledWith(Routes.CareNetwork.EnterCode);
  });

  it("error copy keeps the contract-specific Persian lines", () => {
    expect(translateLookupError(new SalamatError("NOT_FOUND", "x", 404))).toBe(
      "این QR معتبر نیست یا منقضی شده.",
    );
    expect(translateLookupError(new SalamatError("FORBIDDEN", "x", 403))).toBe(
      "شما نمی‌توانید به این درخواست متصل شوید.",
    );
    expect(translateLookupError(new SalamatError("RATE_LIMITED", "x", 429))).toBe(
      "تعداد تلاش‌ها زیاد است. لطفاً کمی صبر کنید.",
    );
  });
});
