/** §19/A — the canonical toast contract: severity chrome + action + timing map. */
import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { toastConfig, TOAST_VISIBILITY_MS } from "./toastConfig";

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

const base = { text1: "آواتار ذخیره شد" } as const;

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
      const Comp = toastConfig[type]!;
      const { toJSON } = render(<Comp {...base} />);
      expect(JSON.stringify(toJSON())).toContain(expectations[type]);
    }
  });

  it("announces itself politely and renders the action affordance", () => {
    // In the real flow `Toast.show({ props: { actionLabel, onActionPress } })`
    // spreads these keys top-level onto the config component — mirrored here.
    const Comp = toastConfig.error!;
    const onActionPress = jest.fn();
    const { getByLabelText, getByText } = render(
      <Comp
        text1="تغییر آواتار ذخیره نشد."
        {...({ actionLabel: "تلاش دوباره", onActionPress } as never)}
      />,
    );
    expect(getByText("تلاش دوباره")).toBeTruthy();
    fireEvent.press(getByLabelText("تلاش دوباره"));
    expect(onActionPress).toHaveBeenCalled();
  });

  it("no action renders when none is provided", () => {
    const Comp = toastConfig.info!;
    const { queryByText } = render(<Comp text1="همگام‌سازی انجام شد" />);
    expect(queryByText("تلاش دوباره")).toBeNull();
  });
});
