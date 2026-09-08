/**
 * ConnectOptionalScreen — the optional last onboarding step:
 *   - asks the connection question without care-network jargon or roles
 *   - «فعلاً نه» is a first-class exit (completes onboarding)
 *   - both «اتصال» actions enter the REAL connection system
 *     (Root.CareNetwork EnterCode / ScanQR) — nothing invented
 *   - an existing active connection is stated truthfully («اتصال برقرار شد»)
 *     instead of re-asking
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { ConnectOptionalScreen } from "./ConnectOptionalScreen";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

const mockNavigateRef = jest.fn();
jest.mock("@/src/navigation", () => ({
  // Deferred: the factory runs before the outer const initialises.
  navigationRef: { navigate: (...args: unknown[]) => mockNavigateRef(...args) },
  Routes: {
    Root: { CareNetwork: "Root.CareNetwork" },
    CareNetwork: { EnterCode: "CareNetwork.EnterCode", ScanQR: "CareNetwork.ScanQR" },
  },
}));

const mockComplete = jest.fn(async () => {});
jest.mock("@/src/features/account/hooks/useCompleteOnboarding", () => ({
  useCompleteOnboarding: () => mockComplete,
}));

let mockConnections: {
  data?: { items: unknown[] };
  isLoading?: boolean;
} = {};
jest.mock("@/src/features/connection/hooks/useConnections", () => ({
  useConnections: () => mockConnections,
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));


describe("ConnectOptionalScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockConnections = {};
  });

  it("asks the optional connection question when nothing is connected", () => {
    mockConnections = { data: { items: [] }, isLoading: false };
    render(<ConnectOptionalScreen />);
    expect(
      screen.getByText(/آیا می‌خواهید به حساب شخص دیگری/),
    ).toBeTruthy();
    expect(screen.getByText("اتصال با کد")).toBeTruthy();
    expect(screen.getByText("اسکن کد QR")).toBeTruthy();
    expect(screen.queryByText(/مراقب هستید|نقش/)).toBeNull();
  });

  it("«فعلاً نه» completes onboarding — connection is never mandatory", async () => {
    mockConnections = { data: { items: [] }, isLoading: false };
    render(<ConnectOptionalScreen />);
    fireEvent.press(screen.getByText("فعلاً نه"));
    await waitFor(() => {
      expect(mockComplete).toHaveBeenCalledTimes(1);
    });
    expect(mockNavigateRef).not.toHaveBeenCalled();
  });

  it("«اتصال با کد» enters the real CareNetwork code flow", () => {
    mockConnections = { data: { items: [] }, isLoading: false };
    render(<ConnectOptionalScreen />);
    fireEvent.press(screen.getByText("اتصال با کد"));
    expect(mockNavigateRef).toHaveBeenCalledWith("Root.CareNetwork", {
      screen: "CareNetwork.EnterCode",
      params: undefined,
    });
    // Reaching for the flow must NOT complete onboarding by itself — the
    // connection only becomes real after the other side approves.
    expect(mockComplete).not.toHaveBeenCalled();
  });

  it("«اسکن کد QR» enters the real scanner", () => {
    mockConnections = { data: { items: [] }, isLoading: false };
    render(<ConnectOptionalScreen />);
    fireEvent.press(screen.getByText("اسکن کد QR"));
    expect(mockNavigateRef).toHaveBeenCalledWith("Root.CareNetwork", {
      screen: "CareNetwork.ScanQR",
      params: undefined,
    });
  });

  it("states an existing active connection truthfully and moves on", async () => {
    mockConnections = {
      data: { items: [{ id: "c-1" }] },
      isLoading: false,
    };
    render(<ConnectOptionalScreen />);
    expect(screen.getByText("اتصال برقرار شد")).toBeTruthy();
    expect(screen.queryByText("اتصال با کد")).toBeNull();
    fireEvent.press(screen.getByText("ادامه"));
    await waitFor(() => {
      expect(mockComplete).toHaveBeenCalledTimes(1);
    });
  });
});
