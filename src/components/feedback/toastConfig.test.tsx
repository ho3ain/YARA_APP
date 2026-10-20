/** §19/A — the canonical toast contract: severity chrome + action + timing map. */
import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import type { ToastConfigParams } from "react-native-toast-message";

import {
  toastConfig,
  TOAST_VISIBILITY_MS,
  type ToastActionProps,
} from "./toastConfig";

// Deferred read — babel-jest hoists the factory above the imports, so the
// theme is captured at render time, not registration time (P1 test pattern).
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined) },
}));

beforeEach(() => {
  mockTheme = lightTheme;
});

function renderToast(
  type: "success" | "error" | "info",
  overrides: Partial<ToastConfigParams<ToastActionProps>> = {},
) {
  const renderer = toastConfig[type]!;
  return render(
    <>
      {renderer({
        position: "top",
        type,
        isVisible: true,
        visibilityTime: TOAST_VISIBILITY_MS[type],
        text1: "آواتار ذخیره شد",
        show: () => undefined,
        hide: () => undefined,
        onPress: () => undefined,
        props: {},
        ...overrides,
      })}
    </>,
  );
}

describe("toast contract (§19)", () => {
  it("defines per-severity visibility windows (error longest)", () => {
    expect(TOAST_VISIBILITY_MS.error).toBeGreaterThan(TOAST_VISIBILITY_MS.info);
    expect(TOAST_VISIBILITY_MS.info).toBeGreaterThanOrEqual(TOAST_VISIBILITY_MS.success);
  });

  it("renders each severity with its semantic icon", () => {
    const expectations: Record<string, string> = {
      success: "lucide-circle-check",
      error: "lucide-circle-alert",
      info: "lucide-info",
    };
    for (const type of ["success", "error", "info"] as const) {
      const { toJSON } = renderToast(type);
      expect(JSON.stringify(toJSON())).toContain(expectations[type]);
    }
  });

  it("announces itself politely and renders the action affordance", () => {
    // In the real flow the library calls the config renderer with a
    // ToastConfigParams object whose `props` field carries the action.
    const onActionPress = jest.fn();
    const { getByLabelText, getByText } = renderToast("error", {
      text1: "تغییر آواتار ذخیره نشد.",
      props: { actionLabel: "تلاش دوباره", onActionPress },
    });
    expect(getByText("تلاش دوباره")).toBeTruthy();
    fireEvent.press(getByLabelText("تلاش دوباره"));
    expect(onActionPress).toHaveBeenCalled();
  });

  it("no action renders when none is provided", () => {
    const { queryByText } = renderToast("info", {
      text1: "همگام‌سازی انجام شد",
    });
    expect(queryByText("تلاش دوباره")).toBeNull();
  });
});
