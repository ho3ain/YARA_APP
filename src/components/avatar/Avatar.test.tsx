/**
 * P6 — the canonical Avatar component: sizes, fallback ladder, a11y
 * semantics, selection state. Theme injected per the repo's component-test
 * pattern (primitives.test).
 */

import React from "react";
import { render } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { Avatar } from "./Avatar";
import type { AvatarValue } from "@/src/lib/avatar/avatar.types";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

beforeEach(() => {
  mockTheme = lightTheme;
});

const CURATED: AvatarValue = { color: "#7358E8", icon: "Heart" };

describe("Avatar — sizes map to the token steps", () => {
  it.each([
    ["xs", 24],
    ["sm", 32],
    ["md", 40],
    ["lg", 64],
    ["xl", 104],
  ] as const)("%s renders %ipx", (size, pixel) => {
    const { toJSON } = render(<Avatar value={CURATED} size={size} />);
    const json = JSON.stringify(toJSON());
    expect(json).toContain(`"width":${pixel}`);
  });
});

describe("Avatar — the fallback ladder (§37/§38/§40)", () => {
  it("renders the curated icon on the curated color", () => {
    const { UNSAFE_queryAllByType } = render(<Avatar value={CURATED} />);
    const json = JSON.stringify(render(<Avatar value={CURATED} />).toJSON());
    expect(json).toContain("#7358E8");
  });

  it("falls back to initials when no avatar value exists", () => {
    const { getByText } = render(<Avatar value={null} fallbackName="علی کریمی" />);
    // First letter of each word (پارسی: ع + ک).
    expect(getByText("عک")).toBeTruthy();
  });

  it("falls back to the quiet default for a totally unknown name", () => {
    const { getByText } = render(<Avatar value={null} />);
    expect(getByText("؟")).toBeTruthy();
  });

  it("degrades a malformed server value instead of crashing (§38)", () => {
    // Hostile record: unknown icon id, non-hex color — both dropped to null.
    const hostile = { color: "url(https://evil)", icon: "Bomb" } as unknown as AvatarValue;
    const { toJSON } = render(<Avatar value={hostile} />);
    const json = JSON.stringify(toJSON());
    expect(json).not.toContain("evil");
  });
});

describe("Avatar — accessibility (§28)", () => {
  it("is decorative (no label) by default", () => {
    const { toJSON } = render(<Avatar value={CURATED} />);
    const json = JSON.stringify(toJSON());
    expect(json).not.toContain("accessibilityLabel");
  });

  it("announces itself when given a label", () => {
    const { getByLabelText } = render(
      <Avatar value={CURATED} label="آواتار علی" />,
    );
    expect(getByLabelText("آواتار علی")).toBeTruthy();
  });

  it("is a real button with the 44 target when pressable (§29)", () => {
    const { getByLabelText } = render(
      <Avatar
        value={CURATED}
        label="تغییر آواتار"
        onPress={() => undefined}
      />,
    );
    const button = getByLabelText("تغییر آواتار");
    expect(button.props.accessibilityRole).toBe("button");
    const flat = [button.props.style].flat(Infinity).filter(Boolean) as Record<
      string,
      unknown
    >[];
    expect(
      flat.some((s) => s.minHeight === lightTheme.accessibility.touchTarget),
    ).toBe(true);
  });

  it("exposes the selected state for picker cells (§28: not color-only)", () => {
    const { getByLabelText } = render(
      <Avatar value={CURATED} label="گزینه" selected onPress={() => undefined} />,
    );
    expect(getByLabelText("گزینه").props.accessibilityState).toMatchObject({ selected: true });
  });
});
