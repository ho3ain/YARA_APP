import { lightTheme } from "@/src/theme/light";

import React from "react";
import { Text } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";

import { haptics } from "@/src/lib/haptics";
import { AnimatedPressable } from "./AnimatedPressable";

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

/**
 * P2-14 §24 — the canonical press primitive: a11y passthrough, press
 * lifecycle (haptic fires ONCE per press-in — never per frame), and the
 * reduced-motion contract (opacity feedback preserved, scale suppressed —
 * verified at the token layer in motion.test.ts; here the primitive's
 * contract is that `scaleOnPress` is opt-in).
 */
describe("AnimatedPressable", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders children and passes a11y props through to the Pressable", () => {
    const { getByLabelText, getByText } = render(
      <AnimatedPressable accessibilityRole="button" accessibilityLabel="افزودن">
        <Text>افزودن یادآور</Text>
      </AnimatedPressable>,
    );
    expect(getByText("افزودن یادآور")).toBeTruthy();
    expect(getByLabelText("افزودن").props.accessibilityRole).toBe("button");
  });

  it("fires onPress exactly once per tap", () => {
    const onPress = jest.fn();
    const { getByLabelText } = render(
      <AnimatedPressable accessibilityLabel="تأیید" onPress={onPress}>
        <Text>تأیید</Text>
      </AnimatedPressable>,
    );
    fireEvent.press(getByLabelText("تأیید"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("fires the semantic haptic once per press-in — not per frame (P2 §42)", () => {
    const { getByLabelText } = render(
      <AnimatedPressable accessibilityLabel="انتخاب" haptic="selection">
        <Text>انتخاب</Text>
      </AnimatedPressable>,
    );
    const node = getByLabelText("انتخاب");
    fireEvent(node, "pressIn");
    fireEvent(node, "pressIn");
    expect(haptics.selection).toHaveBeenCalledTimes(2);
  });

  it("has NO haptic by default — most controls stay silent (P2 §38)", () => {
    const { getByLabelText } = render(
      <AnimatedPressable accessibilityLabel="بی‌صدا">
        <Text>بی‌صدا</Text>
      </AnimatedPressable>,
    );
    fireEvent(getByLabelText("بی‌صدا"), "pressIn");
    expect(haptics.selection).not.toHaveBeenCalled();
    expect(haptics.toggle).not.toHaveBeenCalled();
    expect(haptics.success).not.toHaveBeenCalled();
  });

  it("keeps interaction working when no animation runs (§57 — plain passthrough)", () => {
    const onPress = jest.fn();
    const { getByLabelText } = render(
      <AnimatedPressable
        accessibilityLabel="کاهش‌حرکت"
        scaleOnPress
        onPress={onPress}
      >
        <Text>کاهش‌حرکت</Text>
      </AnimatedPressable>,
    );
    const node = getByLabelText("کاهش‌حرکت");
    fireEvent(node, "pressIn");
    fireEvent.press(node);
    // The animated layer cannot break the interaction contract.
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
