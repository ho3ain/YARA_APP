/**
 * OnboardingScreen (Account Ready) — Phase 8:
 *   - the role-routed welcome is GONE: no patient/caregiver question and
 *     no role-based routing anywhere on the screen (§1.1, UX-041-era fix)
 *   - «تکمیل پروفایل (اختیاری)» → Account.CreatePatient
 *   - «فعلاً نه» → completes onboarding (PATCH best-effort + store flags),
 *     which store-drives the root phase to Main — no manual navigation
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { OnboardingScreen } from "./OnboardingScreen";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
}));

// The screen only needs the Routes constants — the real index drags the
// navigation container in, which this unit test does not mount.
jest.mock("@/src/navigation", () => {
  const actual = jest.requireActual("@/src/navigation/routes");
  return { Routes: actual.Routes };
});

const mockSetIsOnboarding = jest.fn();
jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: (selector: (s: unknown) => unknown) =>
    selector({
      setIsOnboarding: mockSetIsOnboarding,
      setOnboardingCompleted: jest.fn(),
    }),
}));

const mockComplete = jest.fn(async () => {});
jest.mock("@/src/features/account/hooks/useCompleteOnboarding", () => ({
  useCompleteOnboarding: () => mockComplete,
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));


describe("OnboardingScreen — Account Ready", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("announces the created account and never asks for a role", () => {
    render(<OnboardingScreen />);
    expect(screen.getByText("حساب شما ساخته شد")).toBeTruthy();
    expect(screen.queryByText(/نقش خود را|مراقب|بیمار هستید/)).toBeNull();
  });

  it("routes personalization to CreatePatient — not to any role-specific form", () => {
    render(<OnboardingScreen />);
    fireEvent.press(screen.getByText("تکمیل پروفایل (اختیاری)"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Account.CreatePatient");
    expect(mockComplete).not.toHaveBeenCalled();
  });

  it("«فعلاً نه» completes onboarding without a profile write", async () => {
    render(<OnboardingScreen />);
    fireEvent.press(screen.getByText("فعلاً نه"));
    await waitFor(() => {
      expect(mockComplete).toHaveBeenCalledTimes(1);
    });
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });

  it("marks the onboarding phase active on mount (store-driven gates)", () => {
    render(<OnboardingScreen />);
    expect(mockSetIsOnboarding).toHaveBeenCalledWith(true);
  });
});
