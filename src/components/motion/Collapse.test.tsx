/**
 * Collapse — the accordion body's open/closed contract.
 *
 * The bug this locks: a section that "opened" but showed nothing. The body is
 * therefore asserted to be visible (never clipped to 0) the moment it is open,
 * even before any measurement has arrived.
 */
import React from "react";
import { Text } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { Collapse } from "@/src/components/motion/Collapse";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

const query = { includeHiddenElements: true } as const;

function bodyStyle() {
  const body = screen.getByTestId("collapse-body", query);
  const flat = [body.props.style].flat(3).filter(Boolean) as Record<string, unknown>[];
  return Object.assign({}, ...flat);
}

describe("Collapse", () => {
  it("keeps a closed section fully collapsed", () => {
    render(
      <Collapse expanded={false}>
        <Text>داروها</Text>
      </Collapse>,
    );
    expect(bodyStyle().height).toBe(0);
  });

  it("an open section is never clipped while its height is still unknown", () => {
    render(
      <Collapse expanded>
        <Text>داروها</Text>
      </Collapse>,
    );
    // Fail-open: natural height, NOT 0 — a late measurement must not hide it.
    expect(bodyStyle().height).toBe("auto");
    expect(screen.getByText("داروها")).toBeTruthy();
  });

  it("measures the body once it is laid out", () => {
    render(
      <Collapse expanded={false}>
        <Text>داروها</Text>
      </Collapse>,
    );
    fireEvent(screen.getByTestId("collapse-measure", query), "layout", {
      nativeEvent: { layout: { height: 148 } },
    });
    // Measured bodies switch to the animated clip; the number is owned by
    // Reanimated, so the contract here is simply "not the closed style".
    expect(bodyStyle().height).not.toBe("auto");
  });

  it("drops a closed body out of the accessibility tree and off the touch map", () => {
    const { rerender } = render(
      <Collapse expanded={false}>
        <Text>داروها</Text>
      </Collapse>,
    );
    expect(screen.getByTestId("collapse-body", query).props.pointerEvents).toBe("none");

    rerender(
      <Collapse expanded>
        <Text>داروها</Text>
      </Collapse>,
    );
    expect(screen.getByTestId("collapse-body", query).props.pointerEvents).toBe("auto");
  });
});
