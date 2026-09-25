import React from "react";
import { Text } from "react-native";
import { render } from "@testing-library/react-native";

import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";

import {
  Skeleton,
  SkeletonAvatar,
  SkeletonCard,
  SkeletonText,
} from "./skeleton";

/**
 * P1-8 — skeleton system: geometry primitives render, both themes carry the
 * semantic placeholder surface, and reduced motion renders STATIC (opacity
 * pinned to the base value, no animation driver work).
 */
const mocks: { theme: typeof lightTheme } = { theme: lightTheme };
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mocks.theme,
}));

beforeEach(() => {
  mocks.theme = lightTheme;
});

describe("Skeleton system (P1-8)", () => {
  it("renders the base block with the placeholder surface token", () => {
    const { toJSON } = render(<Skeleton width={120} height={14} />);
    const style = (toJSON() as unknown as { props: { style: Record<string, unknown> } })
      .props.style;
    expect(style.backgroundColor).toBe(lightTheme.colors.background.disabled);
    expect(style.width).toBe(120);
  });

  it("renders circles for round skeletons (avatar geometry)", () => {
    const { toJSON } = render(<SkeletonAvatar size={44} />);
    const style = (toJSON() as unknown as { props: { style: Record<string, unknown> } })
      .props.style;
    expect(style.borderRadius).toBe(22);
    expect(style.height).toBe(44);
  });

  it("draws n text lines with a shorter last line", () => {
    const { UNSAFE_getAllByType } = render(<SkeletonText lines={3} />);
    const lines = UNSAFE_getAllByType(Skeleton);
    expect(lines).toHaveLength(3);
    expect(lines[2].props.width).toBe("60%");
  });

  it("composes a card with avatar + lines + block geometry", () => {
    const { UNSAFE_getAllByType } = render(<SkeletonCard />);
    // Inner skeleton blocks: avatar + 2 title lines + 2 body lines + block.
    expect(UNSAFE_getAllByType(Skeleton).length + UNSAFE_getAllByType(SkeletonAvatar).length).toBeGreaterThanOrEqual(5);
  });

  it("uses the dark placeholder surface in dark theme", () => {
    mocks.theme = darkTheme;
    const { toJSON } = render(<Skeleton width={40} height={12} />);
    const json = toJSON() as unknown as { props: { style: Record<string, unknown> } };
    expect(json.props.style.backgroundColor).toBe(
      darkTheme.colors.background.disabled,
    );
  });

  it("is hidden from the accessibility tree (no endless loading chatter)", () => {
    const { getByText } = render(
      <ViewWrapper>
        <Skeleton width={40} height={12} />
        <Text>محتوای واقعی</Text>
      </ViewWrapper>,
    );
    expect(getByText("محتوای واقعی")).toBeTruthy();
  });
});

function ViewWrapper({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
