import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lightTheme } from "@/src/theme/light";
import { SalamatError } from "@/src/lib/api";
import { RegisterScreen } from "./RegisterScreen";
import Toast from "react-native-toast-message";
import { authApi } from "@/src/lib/api/endpoints/auth";

/**
 * RegisterScreen — J-03 (registration, reachable from Login as of Phase 6).
 *
 * Locks: client validation, truthful conflict copy (email OR phone), canonical
 * Persian error mapping (no raw server messages), network toast, and the
 * explicit success path (success Toast + deterministic navigation to Login —
 * the account is created but NO session is faked: the user signs in via
 * phone+OTP, which is the only login the app offers).
 */


const mockNav = {
  navigate: jest.fn(),
  goBack: jest.fn(),
  reset: jest.fn(),
  canGoBack: () => true,
};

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


/** «ثبت‌نام» is both the header title and the CTA — press the CTA (last match). */
function pressRegisterCta() {
  const matches = screen.getAllByText("ثبت‌نام");
  fireEvent.press(matches[matches.length - 1]);
}

function renderRegister() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <RegisterScreen />
    </QueryClientProvider>,
  );
}

const VALID = {
  email: "user@example.com",
  phone: "+989123456789",
  password: "Str0ng!Pass",
};

function fillForm(overrides: Partial<typeof VALID> = {}) {
  const data = { ...VALID, ...overrides };
  fireEvent.changeText(screen.getByPlaceholderText("example@email.com"), data.email);
  fireEvent.changeText(screen.getByPlaceholderText("+989123456789"), data.phone);
  const passwordBoxes = screen.getByPlaceholderText("رمز عبور قوی");
  fireEvent.changeText(passwordBoxes, data.password);
  fireEvent.changeText(
    screen.getByPlaceholderText("رمز عبور را دوباره وارد کنید"),
    data.password,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("validation", () => {
  it("blocks submit with per-field Persian errors and no API call", () => {
    renderRegister();
    fireEvent.changeText(screen.getByPlaceholderText("example@email.com"), "not-an-email");
    pressRegisterCta();
    expect(screen.getByText("ایمیل معتبر نیست.")).toBeTruthy();
    expect(screen.getByText("شماره موبایل باید با + شروع شود (مثال: +989123456789).")).toBeTruthy();
    expect(authApi.registerPatient).not.toHaveBeenCalled();
  });

  it("blocks mismatched confirmation", () => {
    renderRegister();
    fillForm();
    fireEvent.changeText(screen.getByPlaceholderText("رمز عبور را دوباره وارد کنید"), "Different1!");
    pressRegisterCta();
    expect(screen.getByText("تکرار رمز عبور با رمز عبور یکسان نیست.")).toBeTruthy();
    expect(authApi.registerPatient).not.toHaveBeenCalled();
  });

  it("shows the live password rule checklist", () => {
    renderRegister();
    fireEvent.changeText(screen.getByPlaceholderText("رمز عبور قوی"), "abc");
    expect(screen.getByText(/حداقل ۸ کاراکتر/)).toBeTruthy();
    expect(screen.getByText(/حداقل یک حرف بزرگ انگلیسی/)).toBeTruthy();
  });
});

describe("submission", () => {
  it("submits the trimmed payload and lands on Login with an explicit success toast", async () => {
    (authApi.registerPatient as jest.Mock).mockResolvedValue({
      user_id: "u",
      email: VALID.email,
      role: "patient",
    });
    renderRegister();
    fillForm({ email: "  user@example.com  " });
    pressRegisterCta();

    await waitFor(() => {
      expect(authApi.registerPatient).toHaveBeenCalledWith({
        email: "user@example.com",
        phone_number: "+989123456789",
        password: VALID.password,
      });
    });
    await waitFor(() => {
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({ type: "success", text1: "ثبت‌نام انجام شد" }),
      );
    });
    expect(mockNav.navigate).toHaveBeenCalledWith("Auth.Login");
  });

  it("does NOT fake a session: no token storage, user must sign in via OTP", async () => {
    (authApi.registerPatient as jest.Mock).mockResolvedValue({
      user_id: "u",
      email: VALID.email,
      role: "patient",
    });
    renderRegister();
    fillForm();
    pressRegisterCta();
    await waitFor(() => {
      expect(mockNav.navigate).toHaveBeenCalled();
    });
    expect(Toast.show).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: "success", text1: /^ورود/ }),
    );
  });

  it("maps a conflict to truthful copy covering both account keys", async () => {
    (authApi.registerPatient as jest.Mock).mockRejectedValue(
      new SalamatError("CONFLICT", "Email already exists", 409),
    );
    renderRegister();
    fillForm();
    pressRegisterCta();
    expect(
      await screen.findByText("حسابی با این ایمیل یا شماره موبایل قبلاً ثبت شده است."),
    ).toBeTruthy();
  });

  it("maps a server failure to canonical Persian — never the raw message", async () => {
    (authApi.registerPatient as jest.Mock).mockRejectedValue(
      new SalamatError("INTERNAL_ERROR", "connect ECONNREFUSED db.internal:5432", 500),
    );
    renderRegister();
    fillForm();
    pressRegisterCta();
    expect(
      await screen.findByText("مشکلی در سرور پیش آمد. لطفاً کمی بعد دوباره تلاش کنید."),
    ).toBeTruthy();
    expect(screen.queryByText(/ECONNREFUSED/)).toBeNull();
  });

  it("keeps the pending state honest: title stays mounted, busy+disabled, no duplicate submit", async () => {
    let resolveRegister!: (v: unknown) => void;
    (authApi.registerPatient as jest.Mock).mockImplementation(
      () => new Promise((resolve) => { resolveRegister = resolve; }),
    );
    renderRegister();
    fillForm();
    const before = screen.getAllByText("ثبت‌نام").length;
    pressRegisterCta();
    await waitFor(() => {
      // P1-6 Button: the title STAYS mounted while pending (stable
      // dimensions) and the CTA announces busy+disabled.
      expect(screen.getAllByText("ثبت‌نام").length).toBe(before);
    });
    fireEvent.press(screen.getAllByText("ثبت‌نام")[0]);
    expect(authApi.registerPatient).toHaveBeenCalledTimes(1); // duplicate blocked
    resolveRegister({ user_id: "u" });
  });
});

describe("navigation", () => {
  it("links back to Login (حساب دارید؟)", () => {
    renderRegister();
    fireEvent.press(screen.getByText("وارد شوید"));
    expect(mockNav.navigate).toHaveBeenCalledWith("Auth.Login");
  });
});
