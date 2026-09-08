import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { TextInput } from "react-native";
import { lightTheme } from "@/src/theme/light";
import { PinRecoveryCard } from "./PinRecoveryCard";

/**
 * PinRecoveryCard — the emailed-challenge PIN recovery, shared by the lock
 * gate (PinScreen) and SecuritySettingsScreen.
 *
 * One implementation, two mounts: whatever the store decides, both surfaces
 * show the same stages, the same copy, and the same honest delivery notice
 * (including the not-delivered case, which names the transport instead of
 * pretending the email arrived).
 */


const mockPin = {
  startRecovery: jest.fn(),
  verifyRecovery: jest.fn(),
  finishRecovery: jest.fn(),
};

jest.mock("@/src/app/state/pinStore", () => ({
  usePinStore: (selector?: (s: typeof mockPin) => unknown) =>
    selector ? selector(mockPin) : mockPin,
}));

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));


/** The recovery code Input is the only TextInput until the reset stage. */
function textInputs() {
  return screen.UNSAFE_queryAllByType(TextInput);
}

beforeEach(() => jest.clearAllMocks());

it("honestly reports an undelivered email (transport named) and still moves on", async () => {
  mockPin.startRecovery.mockResolvedValue({
    masked_to: "s***@example.com",
    delivered: false,
    transport: "console",
  });
  const onReset = jest.fn();
  render(<PinRecoveryCard onReset={onReset} />);
  fireEvent.press(screen.getByText("ارسال کد به ایمیل"));
  expect(
    await screen.findByText(/فرستاده شد اما تحویل داده نشد/),
  ).toBeTruthy();
  expect(onReset).not.toHaveBeenCalled();
});

it("advances request → verify → reset and calls onReset after destroying the PIN", async () => {
  mockPin.startRecovery.mockResolvedValue({
    masked_to: "s***@example.com",
    delivered: true,
    transport: "smtp",
  });
  mockPin.verifyRecovery.mockResolvedValue(true);
  mockPin.finishRecovery.mockResolvedValue(true);
  const onReset = jest.fn();

  render(<PinRecoveryCard onReset={onReset} />);
  fireEvent.press(screen.getByText("ارسال کد به ایمیل"));
  await screen.findByText(/کد به s\*\*\*@example\.com ارسال شد/);

  fireEvent.changeText(textInputs()[0], "123456");
  fireEvent.press(screen.getByText("تأیید کد"));
  expect(mockPin.verifyRecovery).toHaveBeenCalledWith("123456");

  fireEvent.press(await screen.findByText("حذف پین و انتخاب پین جدید"));
  await waitFor(() => {
    expect(mockPin.finishRecovery).toHaveBeenCalled();
    expect(onReset).toHaveBeenCalledWith(true);
  });
});

it("stays on the verify stage with human copy when the code is wrong", async () => {
  mockPin.startRecovery.mockResolvedValue({
    masked_to: "s***@example.com",
    delivered: true,
    transport: "smtp",
  });
  mockPin.verifyRecovery.mockResolvedValue(false);
  const onReset = jest.fn();

  render(<PinRecoveryCard onReset={onReset} />);
  fireEvent.press(screen.getByText("ارسال کد به ایمیل"));
  await screen.findByText(/ارسال شد/);
  fireEvent.changeText(textInputs()[0], "000000");
  fireEvent.press(screen.getByText("تأیید کد"));

  expect(await screen.findByText("کد معتبر نبود (یا منقضی شده بود).")).toBeTruthy();
  expect(screen.queryByText("حذف پین و انتخاب پین جدید")).toBeNull();
  expect(onReset).not.toHaveBeenCalled();
});

it("normalizes Persian-digit recovery codes", async () => {
  mockPin.startRecovery.mockResolvedValue({
    masked_to: "s***@example.com",
    delivered: true,
    transport: "smtp",
  });
  mockPin.verifyRecovery.mockResolvedValue(true);

  render(<PinRecoveryCard onReset={() => undefined} />);
  fireEvent.press(screen.getByText("ارسال کد به ایمیل"));
  await screen.findByText(/ارسال شد/);
  fireEvent.changeText(textInputs()[0], "۱۲۳۴۵۶");
  expect(mockPin.verifyRecovery).not.toHaveBeenCalled(); // until confirmed
  fireEvent.press(screen.getByText("تأیید کد"));
  expect(mockPin.verifyRecovery).toHaveBeenCalledWith("123456");
});
