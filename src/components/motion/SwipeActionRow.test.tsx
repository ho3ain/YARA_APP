/**
 * B2 (§41) — the canonical one-action swipe row.
 *
 * The pure intent math is the contract (thresholds, no partial states): a
 * logical drag opens at the panel width and FIRES at a decisive flick. The
 * rendered row always keeps its children reachable — a swipe is a shortcut,
 * never the only path. RTL mapping is exercised through the same pure math
 * (the component mirrors screen-space to logical space around it).
 */
import React from "react";
import { render } from "@testing-library/react-native";
import { I18nManager, TextInput } from "react-native";

import { lightTheme } from "@/src/theme/light";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

import { SwipeActionRow, swipeIntent } from "./SwipeActionRow";

describe("swipeIntent (B2 pure contract)", () => {
  it("does nothing below the open threshold (partial swipe = cancel)", () => {
    expect(swipeIntent(0)).toEqual({ open: false, fire: false });
    expect(swipeIntent(55)).toEqual({ open: false, fire: false });
  });

  it("opens between the open and fire thresholds", () => {
    expect(swipeIntent(56)).toEqual({ open: true, fire: false });
    expect(swipeIntent(119)).toEqual({ open: true, fire: false });
  });

  it("fires at a decisive flick (≥ fire threshold)", () => {
    expect(swipeIntent(120)).toEqual({ open: false, fire: true });
    expect(swipeIntent(200)).toEqual({ open: false, fire: true });
  });

  it("treats a logical NEGATIVE drag (away from the panel) as cancel", () => {
    expect(swipeIntent(-30)).toEqual({ open: false, fire: false });
    expect(swipeIntent(-300)).toEqual({ open: false, fire: false });
  });
});

describe("SwipeActionRow rendering", () => {
  it("renders the children untouched — the non-gesture path always exists", () => {
    const onPress = jest.fn();
    const { UNSAFE_getByType } = render(
      <SwipeActionRow action={{ key: "a", label: "انجامش دادم", icon: "Check", onPress }}>
        <TextInput testID="row-body" />
      </SwipeActionRow>,
    );
    expect(UNSAFE_getByType(TextInput)).toBeTruthy();
  });

  it("exposes the action for screen readers with its Persian label", () => {
    const onPress = jest.fn();
    const { UNSAFE_getByProps } = render(
      <SwipeActionRow action={{ key: "a", label: "انجامش دادم", icon: "Check", onPress }}>
        <TextInput />
      </SwipeActionRow>,
    );
    const button = UNSAFE_getByProps({ accessibilityRole: "button", accessibilityLabel: "انجامش دادم" });
    expect(button).toBeTruthy();
  });

  it("pins the suite's direction invariant (the component mirrors via I18nManager)", () => {
    // The pure math is direction-free; the component applies the mirror with
    // I18nManager constants. This suite runs LTR — pin that, so a future
    // global forceRTL flips this test's expectation deliberately.
    expect(I18nManager.getConstants().isRTL).toBe(false);
  });
});
