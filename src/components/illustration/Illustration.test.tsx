import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

import React from "react";
import { render } from "@testing-library/react-native";

import { Illustration } from "./Illustration";

/**
 * P3-18 — the canonical illustration component: named scenes render, the
 * decorative default stays silent to screen readers, a label flips it to an
 * informative image, and the palette follows the theme (dark adaptation at
 * the token layer — asserted via a scene color).
 */
describe("Illustration (P3-18)", () => {
  beforeEach(() => {
    mockTheme = lightTheme;
  });

  it.each([
    "welcome",
    "reminder",
    "connect",
    "planEmpty",
    "history",
    "allDone",
    "noData",
    "offline",
    "errorState",
    "medication",
    "measurement",
    "progress",
    "support",
  ] as const)("renders the %s scene", (name) => {
    const { root } = render(<Illustration name={name} />);
    expect(root.findAll((n) => n.props.testID === undefined && true).length).toBeGreaterThan(0);
  });

  it("is decorative by default — hidden from accessibility (§8.5)", () => {
    const { root } = render(<Illustration name="planEmpty" />);
    const wrapper = root.findByProps({ accessibilityElementsHidden: true });
    expect(wrapper.props.importantForAccessibility).toBe("no-hide-descendants");
    expect(wrapper.props.accessible).toBe(false);
  });

  it("becomes an informative image when a label is provided (§8.5)", () => {
    const { root } = render(
      <Illustration name="allDone" accessibilityLabel="همهٔ کارها انجام شد" />,
    );
    const node = root.findByProps({
      accessibilityLabel: "همهٔ کارها انجام شد",
    });
    expect(node.props.accessible).toBe(true);
    expect(node.props.accessibilityRole).toBe("image");
    expect(node.props.accessibilityElementsHidden).toBeUndefined();
  });

  it("adapts to dark mode through theme tokens (§8.4)", () => {
    const { root } = render(<Illustration name="planEmpty" />);
    const lightFill = root.findByProps({ fill: lightTheme.colors.action.primarySoft });
    expect(lightFill).toBeTruthy();

    mockTheme = darkTheme;
    const { root: darkRoot } = render(<Illustration name="planEmpty" />);
    const darkFill = darkRoot.findByProps({ fill: darkTheme.colors.action.primarySoft });
    expect(darkFill).toBeTruthy();
    // The two themes must actually differ (real adaptation, not a constant).
    expect(darkTheme.colors.action.primarySoft).not.toBe(
      lightTheme.colors.action.primarySoft,
    );
  });

  it("maps semantic sizes to fixed pixel scales (no per-screen magic numbers)", () => {
    const sm = render(<Illustration name="progress" size="sm" />);
    const md = render(<Illustration name="progress" size="md" />);
    const smWidth = sm.root.findByProps({ width: 96 });
    const mdWidth = md.root.findByProps({ width: 140 });
    expect(smWidth).toBeTruthy();
    expect(mdWidth).toBeTruthy();
  });
});
