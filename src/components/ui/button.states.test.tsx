import React from "react";
import { ActivityIndicator } from "react-native";
import { fireEvent, render } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { Button } from "./Button";

// Button → AppIcon → lucide-react-native (ESM-only package the jest
// transformIgnorePatterns cannot consume — the repo-wide baseline). These
// tests exercise button states, not glyphs: stub the icon surface.
jest.mock("./AppIcon", () => ({
  AppIcon: () => null,
}));

/**
 * P1-6 — Button state matrix, behavioral checks (not snapshots):
 * disabled > loading/success > pressed, stable content while loading,
 * and honest accessibilityState in every state.
 */
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

beforeEach(() => {
  mockTheme = lightTheme;
});

type TestNode = {
  props: { style?: unknown; accessibilityState?: unknown };
  parent?: TestNode | null;
};
const touchStyleOf = (screen: { getByText: (t: string) => TestNode }) => {
  // Climb from the label to the Pressable — its style prop is the press-state
  // style FUNCTION. (The text's direct parent is the content wrapper, not the
  // Pressable itself.)
  let node: TestNode | undefined = screen.getByText("ثبت");
  while (node && typeof node.props.style !== "function")
    node = node.parent ?? undefined;
  if (!node) throw new Error("Pressable style fn not found");
  const flat = (node.props.style as (s: { pressed: boolean }) => unknown)({ pressed: true });
  return Object.assign({}, ...((Array.isArray(flat) ? flat : [flat]) as object[]));
};

const a11yStateOf = (screen: { getByText: (t: string) => TestNode }, label = "ثبت") => {
  // Climb from the label to the Pressable carrying accessibilityState.
  let node: TestNode | undefined = screen.getByText(label);
  while (node && !node.props.accessibilityState)
    node = node.parent ?? undefined;
  if (!node) throw new Error("accessibilityState not found");
  return node.props.accessibilityState as Record<string, boolean>;
};

describe("Button state matrix (P1-6)", () => {
  it("fires onPress exactly once per tap in the default state", () => {
    const onPress = jest.fn();
    const { getByText } = render(<Button title="ثبت" onPress={onPress} />);
    fireEvent.press(getByText("ثبت"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("blocks presses while loading and keeps the label mounted (no width jump)", () => {
    const onPress = jest.fn();
    const { getByText, UNSAFE_getAllByType } = render(
      <Button title="ثبت" loading onPress={onPress} />,
    );

    // Label stays in the tree so the button's size is content-stable.
    expect(getByText("ثبت")).toBeTruthy();
    // Spinner renders above the dimmed content.
    expect(UNSAFE_getAllByType(ActivityIndicator).length).toBe(1);

    fireEvent.press(getByText("ثبت"));
    expect(onPress).not.toHaveBeenCalled();

    const state = a11yStateOf({ getByText });
    expect(state.busy).toBe(true);
    expect(state.disabled).toBe(true);
  });

  it("blocks presses in the success state and exposes it to accessibility", () => {
    const onPress = jest.fn();
    const { getByText } = render(
      <Button title="ثبت شد" success onPress={onPress} />,
    );

    fireEvent.press(getByText("ثبت شد"));
    expect(onPress).not.toHaveBeenCalled();

    const state = a11yStateOf({ getByText }, "ثبت شد");
    expect(state.disabled).toBe(true);
    expect(state.selected).toBe(true);
  });

  it("never applies pressed feedback while disabled — disabled opacity wins", () => {
    const { getByText } = render(
      <Button title="ثبت" disabled onPress={() => undefined} />,
    );

    // Disabled (0.5), NOT the pressed token (0.7).
    expect(touchStyleOf({ getByText }).opacity).toBe(0.5);
  });

  it("applies the motion pressed token only in the interactive state", () => {
    const { getByText } = render(<Button title="ثبت" onPress={() => undefined} />);
    expect(touchStyleOf({ getByText }).opacity).toBe(
      lightTheme.motion.pressed.opacity,
    );
  });
});
