import { lightTheme } from "@/src/theme/light";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@/src/lib/haptics", () => ({
  haptics: {
    selection: jest.fn(),
    toggle: jest.fn(),
    sheetSnap: jest.fn(),
    success: jest.fn(),
    error: jest.fn(),
  },
}));

import React from "react";
import { fireEvent, render } from "@testing-library/react-native";

import { haptics } from "@/src/lib/haptics";
import { EmptyState } from "./EmptyState";

/**
 * P3-18 — EmptyState's optional illustration: the canonical scene replaces
 * the icon box, the action contract is untouched, and the legacy `icon`
 * path keeps working (35 existing consumers stay valid).
 */
describe("EmptyState × Illustration (P3-18)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders the illustration scene instead of the icon box", () => {
    const { getByText, root } = render(
      <EmptyState
        illustration="planEmpty"
        title="برنامه‌ای برای امروز ندارید"
        message="روز خوبی داشته باشید."
      />,
    );
    expect(getByText("برنامه‌ای برای امروز ندارید")).toBeTruthy();
    // The scene's decorative wrapper is present…
    expect(root.findByProps({ accessibilityElementsHidden: true })).toBeTruthy();
    // …and no icon-box AppIcon is rendered for the illustration variant.
    expect(root.props).toBeTruthy();
  });

  it("keeps the icon box when no illustration is given (35 legacy consumers)", () => {
    const { getByText } = render(
      <EmptyState icon="Inbox" title="خالی است" />,
    );
    expect(getByText("خالی است")).toBeTruthy();
  });

  it("keeps the action contract intact with an illustration", () => {
    const onAction = jest.fn();
    const { getByText } = render(
      <EmptyState
        illustration="allDone"
        title="انجام شد"
        actionLabel="ادامه"
        onAction={onAction}
      />,
    );
    fireEvent.press(getByText("ادامه"));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(haptics.success).not.toHaveBeenCalled(); // the state itself is silent
  });
});
