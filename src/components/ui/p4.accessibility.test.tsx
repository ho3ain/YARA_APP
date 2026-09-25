/**
 * P4 axis tests — Dynamic Type (§24), icon-only pressable a11y (§25/§11),
 * tablet/responsive token contract (§28).
 *
 * These pin the *contracts*, not snapshots: lineHeight scaling follows the
 * OS fontScale, icon-only controls announce themselves, and the canonical
 * Screen/Sheet carry the semantic max-widths.
 */

import React from "react";
import { render } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";

import { AppText } from "./AppText";
import { AppIcon } from "./AppIcon";
import { Sheet } from "./Sheet";
import { Screen } from "../layout/Screen";

let mockFontScale = 1;
// Swap ONLY the hook on the real RN exports — no namespace spread (that
// materializes lazy getters and pulls native TurboModules) and no spyOn on
// the ESM wrapper (which misses the underlying exports object).
jest.mock("react-native", () => {
  const RN = jest.requireActual("react-native");
  Object.defineProperty(RN, "useWindowDimensions", {
    value: () => ({
      fontScale: mockFontScale,
      width: 390,
      height: 844,
      scale: 2,
    }),
    writable: true,
    configurable: true,
  });
  return RN;
});

// Same pattern as primitives.test: hoisted mock keeps the settingsStore /
// AsyncStorage chain out of the component-contract tests.
let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

beforeEach(() => {
  mockFontScale = 1;
  mockTheme = lightTheme;
});

const flattenStyles = (element: { props: { style?: unknown } }) =>
  [element.props.style].flat(Infinity).filter(Boolean) as Record<string, unknown>[];

beforeEach(() => {
  mockFontScale = 1;
});

describe("AppText Dynamic Type (P4-24)", () => {
  it("scales the token lineHeight with the OS fontScale", () => {
    mockFontScale = 2;
    const { getByText } = render(
      <AppText variant="bodyMd">متن بزرگ</AppText>,
    );
    const lineHeights = flattenStyles(getByText("متن بزرگ"))
      .map((s) => s.lineHeight)
      .filter((v): v is number => typeof v === "number");
    // bodyMd token = 16/26 → at fontScale 2 lineHeight must be 52
    expect(lineHeights).toContain(52);
  });

  it("keeps the exact token lineHeight at fontScale 1", () => {
    const { getByText } = render(<AppText variant="bodyMd">متن معمولی</AppText>);
    const lineHeights = flattenStyles(getByText("متن معمولی"))
      .map((s) => s.lineHeight)
      .filter((v): v is number => typeof v === "number");
    expect(lineHeights).toContain(26);
  });

  it("rounds scaled line heights (no fractional px)", () => {
    mockFontScale = 1.3;
    const { getByText } = render(<AppText variant="bodyMd">متن</AppText>);
    const lineHeights = flattenStyles(getByText("متن"))
      .map((s) => s.lineHeight)
      .filter((v): v is number => typeof v === "number");
    expect(lineHeights).toContain(Math.round(26 * 1.3)); // 34
  });

  it("lets an explicit style lineHeight override the scaling", () => {
    mockFontScale = 2;
    const { getByText } = render(
      <AppText variant="bodyMd" style={{ lineHeight: 30 }}>
        خط ثابت
      </AppText>,
    );
    const styles = flattenStyles(getByText("خط ثابت"));
    const last = styles[styles.length - 1] as { lineHeight?: number };
    expect(last.lineHeight).toBe(30);
  });
});

describe("AppIcon pressable a11y (P4-25/§11)", () => {
  it("renders an announcing button with the semantic touch target", () => {
    const { getByLabelText, getByRole } = render(
      <AppIcon name="Bell" onPress={() => undefined} accessibilityLabel="اعلان‌ها" />,
    );
    expect(getByRole("button")).toBeTruthy();
    expect(getByLabelText("اعلان‌ها")).toBeTruthy();
    const flatten = flattenStyles(getByLabelText("اعلان‌ها"));
    expect(flatten.some((s) => s.minHeight === lightTheme.accessibility.touchTarget)).toBe(true);
  });

  it("exposes the disabled state to screen readers", () => {
    const { getByLabelText } = render(
      <AppIcon name="Bell" onPress={() => undefined} disabled accessibilityLabel="اعلان‌ها" />,
    );
    expect(getByLabelText("اعلان‌ها").props.accessibilityState).toEqual({ disabled: true });
  });

  it("keeps decorative icons silent (no onPress → no button role)", () => {
    const { queryByRole } = render(<AppIcon name="Bell" />);
    expect(queryByRole("button")).toBeNull();
  });
});

describe("Tablet/responsive token contract (P4-28)", () => {
  it("defines the semantic max-width tokens", () => {
    expect(lightTheme.layout.contentMaxWidth).toBe(480);
    expect(lightTheme.layout.sheetMaxWidth).toBe(640);
    expect(darkTheme.layout.contentMaxWidth).toBe(480);
  });

  it("Screen centers content at the readable measure", () => {
    const { toJSON } = render(
      <Screen>
        <AppText>محتوا</AppText>
      </Screen>,
    );
    // Non-scrollable path: responsiveStyle lands on the content View, which
    // the host tree exposes (RCTScrollView swallows contentContainerStyle).
    const styles: Record<string, unknown>[] = [];
    const walk = (node: unknown) => {
      if (!node || typeof node !== "object") return;
      const n = node as { props?: { style?: unknown }; children?: unknown };
      const style = n.props?.style;
      if (style) {
        [style].flat(Infinity).filter(Boolean).forEach((s) => {
          if (typeof s === "object") styles.push(s as Record<string, unknown>);
        });
      }
      if (Array.isArray(n.children)) n.children.forEach(walk);
      else if (n.children) walk(n.children);
    };
    const root = toJSON();
    if (Array.isArray(root)) root.forEach(walk);
    else walk(root);
    expect(styles.some((s) => s.maxWidth === 480)).toBe(true);
    expect(styles.some((s) => s.alignSelf === "center")).toBe(true);
  });

  it("Sheet caps at the semantic sheet width", () => {
    const { UNSAFE_getAllByType } = render(
      <Sheet visible onClose={() => undefined} title="شیت">
        <AppText>محتوا</AppText>
      </Sheet>,
    );
    const views = UNSAFE_getAllByType(require("react-native").View);
    const withCap = views.some((v) =>
      flattenStyles(v).some((s) => s.maxWidth === darkTheme.layout.sheetMaxWidth),
    );
    expect(withCap).toBe(true);
  });
});
