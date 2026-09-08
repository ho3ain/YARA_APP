import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lightTheme } from "@/src/theme/light";
import { SalamatError } from "@/src/lib/api";
import { ForgotPasswordScreen } from "./ForgotPasswordScreen";
import { authApi } from "@/src/lib/api/endpoints/auth";

/**
 * ForgotPasswordScreen — J-04 (recovery, reachable from Login as of Phase 6).
 *
 * The privacy-preserving contract matters most: the success view must NOT
 * confirm whether the email exists («اگر … ثبت شده باشد»), and failures map to
 * canonical Persian — never the raw server message.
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
    forgotPassword: jest.fn(),
    me: jest.fn(),
    logout: jest.fn(),
  },
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));


function renderForgot() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ForgotPasswordScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

it("rejects an invalid email locally without an API call", () => {
  renderForgot();
  fireEvent.changeText(screen.getByPlaceholderText("example@email.com"), "nope");
  fireEvent.press(screen.getByText("ارسال لینک بازیابی"));
  expect(screen.getByText("ایمیل معتبر نیست.")).toBeTruthy();
  expect(authApi.forgotPassword).not.toHaveBeenCalled();
});

it("shows the privacy-preserving success view with the submitted email", async () => {
  (authApi.forgotPassword as jest.Mock).mockResolvedValue({ message: "ok" });
  renderForgot();
  fireEvent.changeText(screen.getByPlaceholderText("example@email.com"), "user@example.com");
  fireEvent.press(screen.getByText("ارسال لینک بازیابی"));
  expect(
    await screen.findByText(/اگر ایمیل user@example.com در سیستم ما ثبت شده باشد/),
  ).toBeTruthy();
  expect(screen.getByText("لینک بازیابی ارسال شد")).toBeTruthy();
});

it("the success view never confirms account existence", async () => {
  (authApi.forgotPassword as jest.Mock).mockResolvedValue({ message: "ok" });
  renderForgot();
  fireEvent.changeText(screen.getByPlaceholderText("example@email.com"), "ghost@example.com");
  fireEvent.press(screen.getByText("ارسال لینک بازیابی"));
  await screen.findByText(/ثبت شده باشد/);
  expect(screen.queryByText("حساب شما یافت شد")).toBeNull();
});

it("maps a server failure to canonical Persian — never the raw message", async () => {
  (authApi.forgotPassword as jest.Mock).mockRejectedValue(
    new SalamatError("RATE_LIMITED", "smtp queue full", 429),
  );
  renderForgot();
  fireEvent.changeText(screen.getByPlaceholderText("example@email.com"), "user@example.com");
  fireEvent.press(screen.getByText("ارسال لینک بازیابی"));
  expect(
    await screen.findByText("تعداد تلاش‌های شما زیاد است. لطفاً چند دقیقه دیگر تلاش کنید."),
  ).toBeTruthy();
  expect(screen.queryByText(/smtp/)).toBeNull();
});

it("returns to Login from the success view", async () => {
  (authApi.forgotPassword as jest.Mock).mockResolvedValue({ message: "ok" });
  renderForgot();
  fireEvent.changeText(screen.getByPlaceholderText("example@email.com"), "user@example.com");
  fireEvent.press(screen.getByText("ارسال لینک بازیابی"));
  fireEvent.press(await screen.findByText("بازگشت به صفحه ورود"));
  expect(mockNav.navigate).toHaveBeenCalledWith("Auth.Login");
});
