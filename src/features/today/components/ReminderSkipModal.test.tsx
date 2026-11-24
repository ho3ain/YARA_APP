import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import {
  ReminderSkipModal,
  SKIP_REASON_OPTIONS,
} from "./ReminderSkipModal";

const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

describe("ReminderSkipModal", () => {
  it("renders all predefined skip reason options and informs user about no inventory deduction", () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();

    render(
      <ReminderSkipModal
        visible={true}
        onClose={onClose}
        onConfirmSkip={onConfirm}
        medicationName="لوزارتان ۲۵"
      />,
    );

    expect(screen.getByText("رد کردن نوبت دارو")).toBeTruthy();
    expect(screen.getByText("لوزارتان ۲۵")).toBeTruthy();
    expect(screen.getByText(/از موجودی دارو کسر نخواهد شد/)).toBeTruthy();

    for (const opt of SKIP_REASON_OPTIONS) {
      expect(screen.getByText(opt.label)).toBeTruthy();
    }
  });

  it("allows selecting a predefined reason and confirming skip", () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();

    render(
      <ReminderSkipModal
        visible={true}
        onClose={onClose}
        onConfirmSkip={onConfirm}
      />,
    );

    fireEvent.press(screen.getByText("فراموش کردم"));
    fireEvent.press(screen.getByText("تأیید و رد کردن نوبت"));

    expect(onConfirm).toHaveBeenCalledWith("فراموش کردم");
  });

  it("allows entering a custom reason when 'other' is selected", () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();

    render(
      <ReminderSkipModal
        visible={true}
        onClose={onClose}
        onConfirmSkip={onConfirm}
      />,
    );

    fireEvent.press(screen.getByText("سایر دلایل"));
    const input = screen.getByPlaceholderText("علت را بنویسید...");
    fireEvent.changeText(input, "به دستور پزشک موقتاً قطع شد");
    fireEvent.press(screen.getByText("تأیید و رد کردن نوبت"));

    expect(onConfirm).toHaveBeenCalledWith("به دستور پزشک موقتاً قطع شد");
  });
});
