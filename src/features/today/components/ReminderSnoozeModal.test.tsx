import React from "react";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import {
  ReminderSnoozeModal,
  SNOOZE_OPTIONS,
} from "./ReminderSnoozeModal";

const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

describe("ReminderSnoozeModal", () => {
  it("renders 6 duration options", () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();

    render(
      <ReminderSnoozeModal
        visible={true}
        onClose={onClose}
        onConfirmSnooze={onConfirm}
        medicationName="متفورمین ۵۰۰"
      />,
    );

    expect(screen.getByText("به تعویق انداختن یادآور")).toBeTruthy();
    expect(screen.getByText("متفورمین ۵۰۰")).toBeTruthy();

    for (const opt of SNOOZE_OPTIONS) {
      expect(screen.getByText(opt.label)).toBeTruthy();
    }
  });

  it("selects a duration and calls onConfirmSnooze with target date", () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();

    render(
      <ReminderSnoozeModal
        visible={true}
        onClose={onClose}
        onConfirmSnooze={onConfirm}
      />,
    );

    // Select 1 hour (60 min)
    fireEvent.press(screen.getByText("۱ ساعت"));
    fireEvent.press(screen.getByText("تأیید تعویق"));

    expect(onConfirm).toHaveBeenCalledWith(60, expect.any(Date));
  });
});
