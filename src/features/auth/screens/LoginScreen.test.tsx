import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lightTheme } from "@/src/theme/light";
import { SalamatError, NetworkError, TimeoutError } from "@/src/lib/api";
import { LoginScreen } from "./LoginScreen";
import { ActivityIndicator } from "react-native";
import Toast from "react-native-toast-message";
import { authApi } from "@/src/lib/api/endpoints/auth";
import { useAuthStore } from "@/src/app/state/authStore";

/**
 * LoginScreen — the front door (J-01).
 *
 * Covers the Phase 6 contract: phone step validation and pending state, the
 * OTP step on the canonical CodeInput (masked destination, complete-6 gate,
 * resend affordance), the registration/recovery links (UX-006 — no dead-end
 * front door), canonical Persian error mapping (no raw server messages), and
 * the __DEV__-gated dev skip never existing in production.
 */


// ---- controlled environment ---------------------------------------------
const mockNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  reset: jest.fn(),
  canGoBack: () => true,
};

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => mockNav,
}));

jest.mock("@react-native-community/netinfo", () => ({
  useNetInfo: () => ({ isConnected: true, isInternetReachable: true }),
}));

jest.mock("react-native-toast-message", () => ({
  __esModule: true,
  default: { show: jest.fn() },
  Toast: { show: jest.fn() },
  show: jest.fn(),
}));
jest.mock("@/src/lib/storage/secure", () => ({
  refreshTokenStorage: { set: jest.fn(), get: jest.fn(), clear: jest.fn() },
}));
jest.mock("@/src/app/bootstrap/hydrateAccount", () => ({
  hydrateAccountFromUser: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@/src/lib/api/endpoints/auth", () => ({
  authApi: {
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


function renderLogin() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <LoginScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: "unauthenticated", user: null });
  (authApi.requestOtp as jest.Mock).mockReset();
  (authApi.verifyOtp as jest.Mock).mockReset();
});

describe("phone step", () => {
  it("rejects an invalid phone locally without calling the API", () => {
    renderLogin();
    fireEvent.changeText(screen.getByLabelText("شماره موبایل"), "12345");
    fireEvent.press(screen.getByText("دریافت کد تأیید"));
    expect(screen.getByText("شماره موبایل معتبر نیست.")).toBeTruthy();
    expect(authApi.requestOtp).not.toHaveBeenCalled();
  });

  it("shows a pending state and duplicate-submits are impossible", async () => {
    let resolveOtp!: (v: { message: string }) => void;
    (authApi.requestOtp as jest.Mock).mockImplementation(
      () => new Promise((resolve) => { resolveOtp = resolve; }),
    );
    renderLogin();
    fireEvent.changeText(screen.getByLabelText("شماره موبایل"), "09123456789");
    fireEvent.press(screen.getByText("دریافت کد تأیید"));

    // While pending the canonical Button (P1-6) keeps its title mounted (no
    // width jump), announces busy+disabled, and a second activation cannot
    // reach the API — the handler is unbound while busy.
    await waitFor(() => {
      expect(authApi.requestOtp).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText("دریافت کد تأیید")).toBeTruthy();
    expect(screen.UNSAFE_queryAllByType(ActivityIndicator).length).toBeGreaterThan(0);
    // Climb from the label to the Pressable carrying accessibilityState
    // (the button.states.test pattern — the Text node itself has none).
    let node: { props: { accessibilityState?: unknown }; parent?: unknown } | undefined =
      screen.getByText("دریافت کد تأیید");
    let a11yState: Record<string, unknown> | undefined;
    while (node) {
      if (node.props.accessibilityState) {
        a11yState = node.props.accessibilityState as Record<string, unknown>;
        break;
      }
      node = node.parent as typeof node;
    }
    expect(a11yState).toEqual(expect.objectContaining({ busy: true, disabled: true }));
    expect(authApi.requestOtp).toHaveBeenCalledTimes(1);

    resolveOtp({ message: "sent" });
    await waitFor(() => {
      expect(screen.getByLabelText("کد تأیید، ۰ رقم از ۶ وارد شده")).toBeTruthy();
    });
  });

  it("offers the registration and recovery paths (UX-006 repair)", () => {
    renderLogin();
    fireEvent.press(screen.getByText("ثبت‌نام"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Auth.Register");
    // RV-B021: the label now describes what that screen actually offers. It no
    // longer promises password recovery (the backend serves no such route); it
    // routes to OTP login, which is the recovery path that really works.
    fireEvent.press(screen.getByText("ورود بدون رمز عبور"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Auth.ForgotPassword");
  });

  it("renders no development bypass when __DEV__ is false", () => {
    const globalScope = globalThis as { __DEV__?: boolean };
    const previous = globalScope.__DEV__;
    globalScope.__DEV__ = false;
    try {
      renderLogin();
      expect(screen.queryByText("Skip for Development")).toBeNull();
    } finally {
      globalScope.__DEV__ = previous;
    }
  });
});

describe("OTP step", () => {
  async function enterOtpStep() {
    (authApi.requestOtp as jest.Mock).mockResolvedValue({ message: "sent" });
    renderLogin();
    fireEvent.changeText(screen.getByLabelText("شماره موبایل"), "09123456789");
    fireEvent.press(screen.getByText("دریافت کد تأیید"));
    await waitFor(() => {
      expect(screen.getByLabelText("کد تأیید، ۰ رقم از ۶ وارد شده")).toBeTruthy();
    });
  }

  it("shows the masked destination, not the raw number", async () => {
    await enterOtpStep();
    const masked = screen.getByText(/کد تأیید به شماره/).props.children;
    expect(String(masked)).toContain("••••");
    expect(String(masked)).not.toContain("09123456789");
  });

  it("blocks verification until all six digits are entered", async () => {
    await enterOtpStep();
    const box = screen.getByLabelText("کد تأیید، رقم ۱ از ۶");
    fireEvent.changeText(box, "1");
    fireEvent.press(screen.getByText("تأیید و ورود"));
    expect(screen.getByText("کد تأیید ۶ رقمی را کامل وارد کنید.")).toBeTruthy();
    expect(authApi.verifyOtp).not.toHaveBeenCalled();
  });

  it("verifies with the normalized phone and the entered code", async () => {
    (authApi.verifyOtp as jest.Mock).mockResolvedValue({
      access_token: "a",
      refresh_token: "r",
      user: { user_id: "u", email: "e", role: "patient" },
    });
    await enterOtpStep();
    for (let i = 1; i <= 6; i += 1) {
      fireEvent.changeText(
        screen.getByLabelText(`کد تأیید، رقم ${["۱","۲","۳","۴","۵","۶"][i - 1]} از ۶`),
        String(i),
      );
    }
    fireEvent.press(screen.getByText("تأیید و ورود"));
    await waitFor(() => {
      expect(authApi.verifyOtp).toHaveBeenCalledWith({
        phone: "+989123456789",
        code: "123456",
      });
    });
  });

  it("maps an invalid code to the human copy — not the server message", async () => {
    (authApi.verifyOtp as jest.Mock).mockRejectedValue(
      new SalamatError("UNAUTHORIZED", "Invalid or expired OTP session", 401),
    );
    await enterOtpStep();
    for (let i = 1; i <= 6; i += 1) {
      fireEvent.changeText(
        screen.getByLabelText(`کد تأیید، رقم ${["۱","۲","۳","۴","۵","۶"][i - 1]} از ۶`),
        String(i),
      );
    }
    fireEvent.press(screen.getByText("تأیید و ورود"));
    await waitFor(() => {
      expect(screen.getByText("کد وارد شده نامعتبر یا منقضی است.")).toBeTruthy();
    });
    expect(Toast.show).not.toHaveBeenCalled();
  });

  it("resends through the same request-otp contract and confirms in place", async () => {
    await enterOtpStep();
    fireEvent.press(screen.getByText("ارسال مجدد کد"));
    await waitFor(() => {
      expect(authApi.requestOtp).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText("کد تأیید دوباره ارسال شد.")).toBeTruthy();
  });

  it("maps rate limiting on resend to actionable Persian copy", async () => {
    (authApi.requestOtp as jest.Mock)
      .mockResolvedValueOnce({ message: "sent" })
      .mockRejectedValueOnce(
        new SalamatError("RATE_LIMITED", "Too many requests", 429),
      );
    renderLogin();
    fireEvent.changeText(screen.getByLabelText("شماره موبایل"), "09123456789");
    fireEvent.press(screen.getByText("دریافت کد تأیید"));
    await waitFor(() => {
      expect(screen.getByText("ارسال مجدد کد")).toBeTruthy();
    });
    fireEvent.press(screen.getByText("ارسال مجدد کد"));
    await waitFor(() => {
      expect(screen.getByText("تعداد تلاش‌ها زیاد است. لطفاً چند دقیقه صبر کنید.")).toBeTruthy();
    });
  });

  it("routes network failure to the canonical offline toast and stays put", async () => {
    (authApi.verifyOtp as jest.Mock).mockRejectedValue(new NetworkError("offline"));
    await enterOtpStep();
    for (let i = 1; i <= 6; i += 1) {
      fireEvent.changeText(
        screen.getByLabelText(`کد تأیید، رقم ${["۱","۲","۳","۴","۵","۶"][i - 1]} از ۶`),
        String(i),
      );
    }
    fireEvent.press(screen.getByText("تأیید و ورود"));
    await waitFor(() => {
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({ text1: "عدم دسترسی به اینترنت" }),
      );
    });
    // Still on the OTP step — retry in place.
    expect(screen.getByText("تأیید و ورود")).toBeTruthy();
  });

  it("returns to the phone step with ویرایش شماره", async () => {
    await enterOtpStep();
    fireEvent.press(screen.getByText("ویرایش شماره"));
    expect(screen.getByLabelText("شماره موبایل")).toBeTruthy();
  });

  it("maps a timeout to the timeout copy", async () => {
    (authApi.requestOtp as jest.Mock).mockRejectedValue(new TimeoutError(30000));
    renderLogin();
    fireEvent.changeText(screen.getByLabelText("شماره موبایل"), "09123456789");
    fireEvent.press(screen.getByText("دریافت کد تأیید"));
    await waitFor(() => {
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({ text1: "خطای ارتباط با سرور" }),
      );
    });
  });
});
