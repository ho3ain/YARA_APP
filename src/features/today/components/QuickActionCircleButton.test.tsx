import React from "react";
import { StyleSheet } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { QuickActionCircleButton } from "./QuickActionCircleButton";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

type StyleNode = {
  props?: { style?: unknown };
  children?: readonly StyleNode[];
};

/** Flattened style of the first node in the subtree that paints a circle. */
function findCircleStyle(node: StyleNode): Record<string, unknown> | null {
  if (node.props?.style) {
    const flat = StyleSheet.flatten(node.props.style as never) as unknown as
      Record<string, unknown>;
    if (flat && "backgroundColor" in flat) return flat;
  }
  for (const child of node.children ?? []) {
    const hit = findCircleStyle(child);
    if (hit) return hit;
  }
  return null;
}

function circleStyleOf(testID: string): Record<string, unknown> {
  const style = findCircleStyle(screen.getByTestId(testID) as never);
  if (!style) throw new Error(`no painted circle under ${testID}`);
  return style;
}

describe("QuickActionCircleButton overdue styling (FEAT-003 fix2)", () => {
  it("overdue pending: soft red fill with a stronger (darker) border, not a stronger fill", () => {
    render(
      <QuickActionCircleButton
        isCompleted={false}
        isCompleting={false}
        isOverdue
        testID="qa-circle"
      />,
    );
    const style = circleStyleOf("qa-circle");
    expect(style.backgroundColor).toBe(lightTheme.colors.status.errorSoft);
    expect(style.borderColor).toBe(lightTheme.colors.status.error);
  });

  it("upcoming pending: neutral surface fill and secondary border", () => {
    render(
      <QuickActionCircleButton
        isCompleted={false}
        isCompleting={false}
        testID="qa-circle"
      />,
    );
    const style = circleStyleOf("qa-circle");
    expect(style.backgroundColor).toBe(lightTheme.colors.background.surface);
    expect(style.borderColor).toBe(lightTheme.colors.border.secondary);
  });

  it("completed: success fill is unchanged by isOverdue", () => {
    render(
      <QuickActionCircleButton
        isCompleted
        isCompleting={false}
        isOverdue
        testID="qa-circle"
      />,
    );
    const style = circleStyleOf("qa-circle");
    expect(style.backgroundColor).toBe(lightTheme.colors.status.success);
    expect(style.borderColor).toBe(lightTheme.colors.status.success);
  });
});
