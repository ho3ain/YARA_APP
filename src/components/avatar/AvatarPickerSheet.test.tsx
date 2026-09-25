/**
 * P6 — the canonical avatar picker: draft isolation (cancel never persists),
 * shuffle previewing, confirm gating, duplicate-submit guard, and a11y of
 * the curated grid.
 */

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { AvatarPickerSheet } from "./AvatarPickerSheet";
import { avatarColorOptions } from "@/src/lib/avatar/avatar.constants";
import type { AvatarValue } from "@/src/lib/avatar/avatar.types";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

const mockSelection = jest.fn();
jest.mock("@/src/lib/haptics", () => ({
  haptics: {
    selection: (...args: unknown[]) => mockSelection(...(args as [])),
    toggle: jest.fn(),
    sheetSnap: jest.fn(),
    success: jest.fn(),
    error: jest.fn(),
  },
}));

beforeEach(() => {
  mockTheme = lightTheme;
  mockSelection.mockClear();
});

const CURRENT: AvatarValue = { color: "#7358E8", icon: "User" };

function renderPicker(overrides: Partial<Parameters<typeof AvatarPickerSheet>[0]> = {}) {
  const onConfirm = jest.fn();
  const onClose = jest.fn();
  const utils = render(
    <AvatarPickerSheet
      visible
      value={CURRENT}
      onConfirm={onConfirm}
      onClose={onClose}
      {...overrides}
    />,
  );
  return { onConfirm, onClose, ...utils };
}

describe("AvatarPickerSheet (P6 §16/§19/§20/§42/§43)", () => {
  it("opens on the current avatar and confirms it after an explicit tap", async () => {
    const { onConfirm } = renderPicker();
    await screen.findByText("این تصویر نمایندهٔ شما در یارا است.");
    fireEvent.press(screen.getByLabelText("تأیید"));
    expect(onConfirm).toHaveBeenCalledWith(CURRENT);
  });

  it("drafts a color + icon selection locally, then confirms the composite", async () => {
    const { onConfirm } = renderPicker();
    await screen.findByText("این تصویر نمایندهٔ شما در یارا است.");

    fireEvent.press(screen.getByLabelText("سبز سلامت"));
    fireEvent.press(screen.getByLabelText("قلب"));
    // Selection rides the semantic haptic layer (§26).
    expect(mockSelection).toHaveBeenCalledTimes(2);

    fireEvent.press(screen.getByLabelText("تأیید"));
    // The green option resolves from the curated token mapping — assert
    // against the mapping, not a copied hex.
    expect(onConfirm).toHaveBeenCalledWith({
      color: avatarColorOptions(lightTheme).green,
      icon: "Heart",
    });
  });

  it("the confirmed value always carries both parts after a color-only draft reset", async () => {
    const { onConfirm } = renderPicker();
    await screen.findByText("این تصویر نمایندهٔ شما در یارا است.");
    fireEvent.press(screen.getByLabelText("نارنجی گرم"));
    fireEvent.press(screen.getByLabelText("تأیید"));
    const payload = onConfirm.mock.calls[0][0] as AvatarValue;
    expect(payload.icon).toBe("User"); // kept from the opening value
    expect(payload.color).toBeTruthy();
  });

  it("shuffle produces a new draft without confirming anything (§19)", async () => {
    const { onConfirm } = renderPicker();
    await screen.findByText("این تصویر نمایندهٔ شما در یارا است.");
    fireEvent.press(screen.getByText("تصویر دیگری"));
    expect(onConfirm).not.toHaveBeenCalled(); // preview only — persist on تأیید
  });

  it("cancel closes without calling the server callback (§43)", async () => {
    const { onClose, onConfirm } = renderPicker();
    await screen.findByText("این تصویر نمایندهٔ شما در یارا است.");
    fireEvent.press(screen.getByLabelText("سبز سلامت"));
    fireEvent.press(screen.getByText("انصراف"));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("the confirm button blocks duplicate submits while saving (§42)", async () => {
    const { onConfirm } = renderPicker({ confirming: true });
    await screen.findByText("در حال ذخیره…");
    fireEvent.press(screen.getByLabelText("در حال ذخیره…"));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("every option announces its Persian label and selected state (§28)", async () => {
    renderPicker();
    await screen.findByText("این تصویر نمایندهٔ شما در یارا است.");
    const heart = screen.getByLabelText("قلب");
    expect(heart.props.accessibilityRole).toBe("button");
    expect(heart.props.accessibilityState.selected).toBe(false);
    const user = screen.getByLabelText("کاربر");
    expect(user.props.accessibilityState.selected).toBe(true);
  });

  it("a null opening value still confirms a complete selection (§40)", async () => {
    const { onConfirm } = renderPicker({ value: null });
    await screen.findByText("این تصویر نمایندهٔ شما در یارا است.");
    fireEvent.press(screen.getByLabelText("گل"));
    fireEvent.press(screen.getByLabelText("تأیید"));
    await waitFor(() => {
      const payload = onConfirm.mock.calls[0][0] as AvatarValue;
      expect(payload.icon).toBe("Flower");
      expect(payload.color).toBeTruthy();
    });
  });
});
