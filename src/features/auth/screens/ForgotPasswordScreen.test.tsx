import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { ForgotPasswordScreen } from "./ForgotPasswordScreen";
import { authApi } from "@/src/lib/api/endpoints/auth";

/**
 * ForgotPasswordScreen — RV-B021 (P1).
 *
 * WHY THESE TESTS REPLACED THE PREVIOUS ONES
 * ------------------------------------------
 * The previous suite mocked `authApi.forgotPassword` to RESOLVE and then
 * asserted the «لینک بازیابی ارسال شد» success view. That pinned a contract
 * which cannot hold in production: the backend has no such route.
 *
 *   POST /auth/forgot-password -> 404
 *     {"code":"NOT_FOUND","message":"Cannot POST /auth/forgot-password"}
 *
 * It is also absent from the live OpenAPI document (272 paths / 334 operations),
 * and there is no password-reset token, reset route or recovery-link email
 * anywhere in the backend. So every real tap of «ارسال لینک بازیابی» produced
 * «خطای غیرمنتظره. لطفاً دوباره تلاش کنید.» — a dead end the mock hid.
 *
 * These tests pin the corrected semantics instead: the capability is named as
 * unavailable, the user is routed to the login path that really works (OTP:
 * POST /auth/phone/request-otp + /auth/phone/verify-otp, both live), and no
 * request is made to a route that does not exist.
 */

const mockNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  canGoBack: () => true,
};

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
}));

jest.mock("@/src/lib/api/endpoints/auth", () => ({
  authApi: {
    devLogin: jest.fn(),
    requestOtp: jest.fn(),
    verifyOtp: jest.fn(),
    registerPatient: jest.fn(),
    refresh: jest.fn(),
    me: jest.fn(),
    logout: jest.fn(),
  },
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

beforeEach(() => {
  jest.clearAllMocks();
});

// No QueryClientProvider on purpose: the screen must not depend on react-query
// at all now. If it ever re-acquires a mutation, this render throws.
function renderScreen() {
  return render(<ForgotPasswordScreen />);
}

it("states plainly that email recovery is not available in this version", () => {
  renderScreen();
  expect(screen.getByText("ارسال لینک بازیابی فعال نیست")).toBeTruthy();
  expect(
    screen.getByText(
      /در این نسخه امکان ارسال لینک بازیابی رمز عبور از طریق ایمیل وجود ندارد/,
    ),
  ).toBeTruthy();
});

it("never promises that a recovery link was sent", () => {
  renderScreen();
  expect(screen.queryByText("لینک بازیابی ارسال شد")).toBeNull();
  expect(screen.queryByText(/ارسال خواهد شد/)).toBeNull();
  expect(screen.queryByText(/لینک بازیابی به آن ارسال/)).toBeNull();
});

it("offers the login path that actually works, and navigates to it", () => {
  renderScreen();
  expect(
    screen.getByText(
      /با کد یک‌بار مصرفی که به شمارهٔ موبایل ثبت‌شدهٔ شما ارسال می‌شود وارد شوید/,
    ),
  ).toBeTruthy();

  fireEvent.press(screen.getByText("ورود با کد یک‌بار مصرف"));
  expect(mockNav.navigate).toHaveBeenCalledWith("Auth.Login");
});

it("collects no email and renders no recovery form", () => {
  renderScreen();
  expect(screen.queryByPlaceholderText("example@email.com")).toBeNull();
  expect(screen.queryByText("ارسال لینک بازیابی")).toBeNull();
});

it("calls no auth endpoint — least of all one the backend does not serve", () => {
  renderScreen();
  fireEvent.press(screen.getByText("ورود با کد یک‌بار مصرف"));

  expect(authApi).not.toHaveProperty("forgotPassword");
  for (const fn of Object.values(authApi)) {
    expect(fn).not.toHaveBeenCalled();
  }
});
