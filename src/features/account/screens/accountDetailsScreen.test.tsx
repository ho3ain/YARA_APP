/**
 * The page behind «جزئیات حساب».
 *
 * Two things are worth pinning here. First, the page reads the records the app
 * already hydrated — it does not go back to `/auth/me` for an email that is
 * already on screen. Second, the one destructive action on it still asks first,
 * because this is the only place in the redesign that can end a session.
 */

import React from "react";
import { Alert } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { useAccountStore } from "@/src/app/state/accountStore";
import { useAuthStore } from "@/src/app/state/authStore";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";
import type { UserRole } from "@/src/features/auth/types/auth.types";

import { AccountDetailsScreen } from "./AccountDetailsScreen";

const mockWithCompletion = jest.fn();
const mockAccountMe = jest.fn();
const mockLogout = jest.fn();
const mockClearRefresh = jest.fn();
const mockStackNavigate = jest.fn();
const mockRefNavigate = jest.fn();
let mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({
    isReady: () => true,
    navigate: (...args: unknown[]) => mockRefNavigate(...args),
  }),
  useNavigation: () => ({
    navigate: (...args: unknown[]) => mockStackNavigate(...args),
    goBack: jest.fn(),
    setOptions: jest.fn(),
    getState: () => ({ index: 1 }),
  }),
}));

jest.mock("@/src/lib/api/endpoints", () => ({
  accountApi: {
    me: () => mockAccountMe(),
    updateOnboardingStatus: jest.fn(),
  },
  // `useLogout` ends the session through the *auth* api, and nothing else.
  authApi: {
    // B-FIX: logout now carries the stored refresh token (the backend
    // revokes BY token); the assertion pins the exact argument.
    logout: (token?: string) => mockLogout(token),
  },
  patientApi: {
    me: jest.fn(),
    meWithCompletion: () => mockWithCompletion(),
    create: jest.fn(),
    update: jest.fn(),
  },
  caregiverApi: { me: jest.fn(), update: jest.fn() },
}));

jest.mock("@/src/lib/storage/secure", () => ({
  refreshTokenStorage: {
    get: () => Promise.resolve("stored-refresh-token"),
    clear: () => mockClearRefresh(),
  },
}));

const queryClientOptions = {
  queries: { retry: false, gcTime: 0, staleTime: 0 },
  mutations: { retry: false },
} as const;

function signIn(role: UserRole) {
  useAuthStore.setState({
    status: "authenticated",
    user: { user_id: "u-1", email: "sara@example.com", role },
  });
  useAccountStore.getState().clearAccount();
  useAccountStore.setState({
    accountInfo: { userId: "u-1", email: "sara@example.com", role },
    selfPatient:
      role === "patient"
        ? {
            patient_id: "p-1",
            user_id: "u-1",
            first_name: "سارا",
            last_name: "محمدی",
            nickname: "سارا",
            date_of_birth: "1990-05-20",
            gender: "female",
            timezone: "Asia/Tehran",
            preferred_language: "fa",
            created_at: "2026-01-01T00:00:00.000Z",
          }
        : null,
  });
}

function renderScreen() {
  const queryClient = new QueryClient({ defaultOptions: queryClientOptions });
  return render(
    <QueryClientProvider client={queryClient}>
      <AccountDetailsScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockTheme = lightTheme;
  mockWithCompletion.mockResolvedValue({
    patient: { patient_id: "p-1", first_name: "سارا", last_name: "محمدی" },
    profile_completion: { percentage: 75, missingFields: ["height_cm"], isComplete: false },
  });
});

describe("the account facts", () => {
  it("prints the records the app already has, in Persian, without a second read", async () => {
    signIn("patient");
    renderScreen();

    await waitFor(() => expect(screen.getByText("sara@example.com")).toBeTruthy());

    expect(screen.getByText("بیمار")).toBeTruthy();
    // Jalali with Persian digits, through the app's one calendar formatter.
    expect(screen.getByText("۳۰ اردیبهشت ۱۳۶۹")).toBeTruthy();
    expect(screen.getByText("فارسی")).toBeTruthy();
    expect(screen.getByText("Asia/Tehran")).toBeTruthy();
    // The score is the backend's percentage, not a client-side field count — and
    // it is the only thing on this page that has to be fetched, so it arrives
    // after everything else.
    await waitFor(() => expect(screen.getByText("۷۵٪")).toBeTruthy());
    // …and nothing re-fetched it.
    expect(mockAccountMe).not.toHaveBeenCalled();
  });

  it("leaves out a field the account does not have", async () => {
    signIn("pharmacist");
    renderScreen();

    await waitFor(() => expect(screen.getByText("داروساز")).toBeTruthy());
    // One render tick, so "not shown" cannot be confused with "not yet shown".
    await waitFor(() => expect(screen.getByText("خروج از حساب")).toBeTruthy());

    expect(screen.queryByText("تاریخ تولد")).toBeNull();
    expect(screen.queryByText("منطقهٔ زمانی")).toBeNull();
    expect(screen.queryByText("تکمیل پروفایل")).toBeNull();
    // A role with no care network gets no door to one.
    expect(screen.queryByText("شبکه مراقبت")).toBeNull();
    expect(mockWithCompletion).not.toHaveBeenCalled();
  });
});

describe("the two exits", () => {
  it("opens the care network through the root that hosts it", async () => {
    signIn("patient");
    renderScreen();

    await waitFor(() => expect(screen.getByText("شبکه مراقبت")).toBeTruthy());
    fireEvent.press(screen.getByText("شبکه مراقبت"));

    expect(mockRefNavigate).toHaveBeenCalledWith(Routes.Root.CareNetwork, {
      screen: Routes.CareNetwork.Home,
    });
  });

  it("asks before ending the session, and only then clears it", async () => {
    signIn("patient");
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    try {
      renderScreen();
      await waitFor(() => expect(screen.getByText("خروج از حساب")).toBeTruthy());

      fireEvent.press(screen.getByText("خروج از حساب"));
      expect(alert).toHaveBeenCalledTimes(1);
      // Nothing was torn down by the tap alone.
      expect(mockLogout).not.toHaveBeenCalled();

      const [, , buttons] = alert.mock.calls[0] as unknown as [
        string,
        string,
        { text: string; style?: string; onPress?: () => void }[],
      ];
      expect(buttons.map((button) => button.text)).toEqual(["انصراف", "خروج"]);
      expect(buttons[1].style).toBe("destructive");

      await Promise.resolve(buttons[1].onPress?.());
      await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
      // The revocation rides the stored token — not an empty body.
      expect(mockLogout).toHaveBeenCalledWith("stored-refresh-token");
      expect(mockClearRefresh).toHaveBeenCalledTimes(1);
      expect(useAuthStore.getState().status).toBe("unauthenticated");
    } finally {
      alert.mockRestore();
    }
  });
});

describe("privacy & data doors (Phase 10)", () => {
  it("opens the canonical consents and data-control surfaces — no duplication", async () => {
    signIn("patient");
    renderScreen();
    await waitFor(() => expect(screen.getByText("حریم خصوصی و رضایت‌نامه‌ها")).toBeTruthy());
    fireEvent.press(screen.getByText("حریم خصوصی و رضایت‌نامه‌ها"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Settings.Consents);
    fireEvent.press(screen.getByText("حساب و داده‌های من"));
    expect(mockStackNavigate).toHaveBeenCalledWith(Routes.Settings.Data);
  });

  it("states the logout consequence instead of a generic are-you-sure", async () => {
    signIn("patient");
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    try {
      renderScreen();
      await waitFor(() => expect(screen.getByText("خروج از حساب")).toBeTruthy());

      fireEvent.press(screen.getByText("خروج از حساب"));
      expect(alert).toHaveBeenCalledWith(
        "خروج از حساب",
        expect.stringContaining("کد تأیید شماره موبایل"),
        expect.anything(),
      );
      const message = String(alert.mock.calls[0][1]);
      // No generic question wording; the record-preservation truth is stated.
      expect(message).not.toContain("مطمئن هستید");
      expect(message).toContain("باقی می‌ماند");
    } finally {
      alert.mockRestore();
    }
  });
});
