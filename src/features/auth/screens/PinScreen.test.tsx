import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { TextInput } from "react-native";
import { lightTheme } from "@/src/theme/light";
import { PinScreen } from "./PinScreen";

/**
 * PinScreen — the unlock gate (J-05).
 *
 * Locks the Phase 6 repair: the forgotten-PIN control no longer navigates to
 * an unmounted route — it opens the SAME recovery card the settings screen
 * uses (one implementation, PinRecoveryCard), and after the emailed challenge
 * destroys the old PIN the gate re-enrols a new one inline. Wrong-PIN copy,
 * cooldown messaging, and Persian-digit input tolerance are covered too.
 */


const mockPin = {
  isPinEnabled: true,
  isUnlocked: false,
  secretMissing: false,
  failures: 0,
  lockedUntil: null as string | null,
  serverState: { attempts_left: 4, consecutive_failures: 1 } as unknown,
  lastError: null,
  checking: false,
  pendingRecoveryVerifier: null,
  verifyPin: jest.fn(),
  enroll: jest.fn(),
  startRecovery: jest.fn(),
  verifyRecovery: jest.fn(),
  finishRecovery: jest.fn(),
  remainingCooldownMs: jest.fn(() => 0),
  canAttemptNow: jest.fn(() => true),
};

jest.mock("@/src/app/state/pinStore", () => ({
  usePinStore: (selector?: (s: typeof mockPin) => unknown) =>
    selector ? selector(mockPin) : mockPin,
}));

jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: (selector?: (s: unknown) => unknown) =>
    selector ? selector({ local: { hapticsEnabled: false } }) : {},
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));


/** All TextInputs currently mounted (query by type — Inputs carry no a11y label). */
function textInputs() {
  return screen.UNSAFE_queryAllByType(TextInput);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPin.remainingCooldownMs.mockReturnValue(0);
  mockPin.secretMissing = false;
});

describe("verify", () => {
  it("shows the wrong-PIN error and keeps the gate shut", async () => {
    mockPin.verifyPin.mockResolvedValue(false);
    render(<PinScreen />);
    fireEvent.changeText(screen.getByPlaceholderText("رمز را وارد کنید"), "9999");
    fireEvent.press(screen.getByText("ورود"));
    expect(await screen.findByText("رمز وارد شده اشتباه است")).toBeTruthy();
    expect(mockPin.verifyPin).toHaveBeenCalledWith("9999");
  });

  it("normalizes Persian-digit input before verification", async () => {
    mockPin.verifyPin.mockResolvedValue(true);
    render(<PinScreen />);
    fireEvent.changeText(screen.getByPlaceholderText("رمز را وارد کنید"), "۱۲۳۴");
    fireEvent.press(screen.getByText("ورود"));
    await waitFor(() => {
      expect(mockPin.verifyPin).toHaveBeenCalledWith("1234");
    });
  });

  it("announces remaining attempts from the account counter", () => {
    render(<PinScreen />);
    expect(screen.getByText(/تلاش دیگر پیش از قفل موقت/)).toBeTruthy();
  });

  it("blocks verification while a cooldown is running and explains why", () => {
    mockPin.remainingCooldownMs.mockReturnValue(45_000);
    render(<PinScreen />);
    expect(screen.getByText(/ثانیه صبر کنید/)).toBeTruthy();
    fireEvent.changeText(screen.getByPlaceholderText("رمز را وارد کنید"), "1234");
    fireEvent.press(screen.getByText("ورود"));
    // The gate refuses the attempt — the store is never consulted.
    expect(mockPin.verifyPin).not.toHaveBeenCalled();
  });

  it("explains the missing-secret state instead of accepting any input", () => {
    mockPin.secretMissing = true;
    render(<PinScreen />);
    expect(screen.getByText(/راز آن روی این نصب نیست/)).toBeTruthy();
    expect(screen.queryByPlaceholderText("رمز را وارد کنید")).toBeNull();
    fireEvent.press(screen.getByText("ورود"));
    expect(mockPin.verifyPin).not.toHaveBeenCalled();
  });
});

describe("forgotten PIN — real recovery at the gate", () => {
  it("opens the shared recovery card instead of a dead navigation", () => {
    render(<PinScreen />);
    fireEvent.press(screen.getByText("پین را فراموش کرده‌ام"));
    expect(screen.getByText("بازنشانی پین")).toBeTruthy();
    expect(screen.getByText("ارسال کد به ایمیل")).toBeTruthy();
  });

  it("cancel returns to PIN entry", () => {
    render(<PinScreen />);
    fireEvent.press(screen.getByText("پین را فراموش کرده‌ام"));
    fireEvent.press(screen.getByText("انصراف"));
    expect(screen.getByPlaceholderText("رمز را وارد کنید")).toBeTruthy();
  });

  it("after a successful reset, enrols the replacement PIN inline and unlocks", async () => {
    mockPin.startRecovery.mockResolvedValue({ masked_to: "s***@x.com", delivered: true, transport: "smtp" });
    mockPin.verifyRecovery.mockResolvedValue(true);
    mockPin.finishRecovery.mockResolvedValue(true);
    mockPin.enroll.mockResolvedValue({ ok: true });

    render(<PinScreen />);
    fireEvent.press(screen.getByText("پین را فراموش کرده‌ام"));
    fireEvent.press(screen.getByText("ارسال کد به ایمیل"));

    // The recovery code Input is the only TextInput on this stage.
    await waitFor(() => {
      expect(screen.getByText("کد ۶ رقمی")).toBeTruthy();
    });
    fireEvent.changeText(textInputs()[0], "123456");
    fireEvent.press(screen.getByText("تأیید کد"));

    fireEvent.press(await screen.findByText("حذف پین و انتخاب پین جدید"));

    // Enroll the replacement (two Inputs: pin + confirm)
    await waitFor(() => {
      expect(textInputs().length).toBe(2);
    });
    fireEvent.changeText(textInputs()[0], "927153");
    fireEvent.changeText(textInputs()[1], "927153");
    fireEvent.press(screen.getByText("فعال کردن قفل"));

    await waitFor(() => {
      expect(mockPin.enroll).toHaveBeenCalledWith("927153");
    });
  });

  it("rejects a mismatched replacement PIN without calling enroll", async () => {
    mockPin.startRecovery.mockResolvedValue({ masked_to: "s***@x.com", delivered: true, transport: "smtp" });
    mockPin.verifyRecovery.mockResolvedValue(true);
    mockPin.finishRecovery.mockResolvedValue(true);

    render(<PinScreen />);
    fireEvent.press(screen.getByText("پین را فراموش کرده‌ام"));
    fireEvent.press(screen.getByText("ارسال کد به ایمیل"));
    await waitFor(() => {
      expect(screen.getByText("کد ۶ رقمی")).toBeTruthy();
    });
    fireEvent.changeText(textInputs()[0], "123456");
    fireEvent.press(screen.getByText("تأیید کد"));
    fireEvent.press(await screen.findByText("حذف پین و انتخاب پین جدید"));

    await waitFor(() => {
      expect(textInputs().length).toBe(2);
    });
    fireEvent.changeText(textInputs()[0], "927153");
    fireEvent.changeText(textInputs()[1], "000000");
    fireEvent.press(screen.getByText("فعال کردن قفل"));
    // The mismatched replacement never reaches the store.
    expect(mockPin.enroll).not.toHaveBeenCalled();
  });
});
