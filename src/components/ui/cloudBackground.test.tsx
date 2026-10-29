/**
 * The atmospheric layer behind the account header.
 *
 * Three promises, and no fourth: it is decoration (invisible to assistive tech),
 * it is cheap (one static SVG — no image, no blur filter, no animation, so it
 * costs nothing while the page scrolls), and it honours the theme instead of
 * being a light-only effect. The gradient stop opacities are the one thing this
 * test reads out loud, because "dark mode at half strength" is otherwise a claim
 * in a comment.
 */

import React from "react";
import { render, screen } from "@testing-library/react-native";

import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";

import { CLOUD_BAND_HEIGHT, CloudBackground } from "./CloudBackground";

let mockTheme = lightTheme;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

/**
 * Every gradient stop's alpha, as a 0–1 number.
 *
 * `react-native-svg` folds a gradient's `<Stop>` children into the parent's
 * `gradient` prop as a flat `[offset, packedColor, offset, packedColor, …]` list,
 * where the colour is ARGB-packed — so the stop's opacity is the colour's own
 * high byte. Reading it this way is what makes "dark mode at 45% strength"
 * something a test can check instead of something a comment claims.
 */
function stopOpacities(toJSON: () => unknown): number[] {
  const found: number[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const gradient = (node as { props?: { gradient?: unknown } }).props?.gradient;
    if (Array.isArray(gradient)) {
      for (let index = 1; index < gradient.length; index += 2) {
        const packed = Number(gradient[index]);
        if (Number.isFinite(packed)) found.push(((packed >>> 24) & 0xff) / 255);
      }
    }
    for (const child of (node as { children?: unknown[] }).children ?? []) walk(child);
  };
  walk(toJSON());
  return found;
}

beforeEach(() => {
  mockTheme = lightTheme;
});

describe("CloudBackground", () => {
  it("is decoration: hidden from assistive tech and never touchable", () => {
    const { toJSON } = render(<CloudBackground />);

    // `includeHiddenElements`: the layer hides itself from assistive tech on
    // purpose, which is exactly the property being asserted below.
    const root = screen.getByTestId("cloud-background", { includeHiddenElements: true });
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(root.props.importantForAccessibility).toBe("no-hide-descendants");
    expect(root.props.pointerEvents).toBe("none");
    // Static: no animated values anywhere in the tree.
    expect(JSON.stringify(toJSON())).not.toContain("Animated");
  });

  it("is a band of a fixed height, not a full-page backdrop", () => {
    const styleOf = () =>
      screen.getByTestId("cloud-background", { includeHiddenElements: true }).props.style;

    const { rerender } = render(<CloudBackground />);
    expect(styleOf()).toEqual(
      expect.arrayContaining([expect.objectContaining({ height: CLOUD_BAND_HEIGHT })]),
    );

    rerender(<CloudBackground height={CLOUD_BAND_HEIGHT / 2} />);
    expect(styleOf()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ height: CLOUD_BAND_HEIGHT / 2 }),
      ]),
    );
  });

  it("fades in and out, so neither edge of the band is a hard line", () => {
    const { toJSON } = render(<CloudBackground />);

    // The last two gradients are the veils: the entrance (page colour → nothing)
    // and the dissolve (nothing → page colour). Both must reach full opacity at
    // one end, which is what makes the band meet the page without a seam.
    const opacities = stopOpacities(toJSON);
    expect(opacities.filter((value) => value === 1).length).toBeGreaterThanOrEqual(2);
    expect(opacities).toContain(0);
  });

  it("keeps its strength in light mode and drops to a whisper in dark mode", () => {
    // The two veils are opaque page colour in both modes; the mist between them
    // is what changes, and on a deep-teal page a bright wash would glare.
    const mist = (values: number[]) =>
      Math.max(...values.filter((value) => value > 0 && value < 1));

    const light = render(<CloudBackground />);
    const lightMist = mist(stopOpacities(light.toJSON));
    light.unmount();

    mockTheme = darkTheme;
    const dark = render(<CloudBackground />);
    const darkMist = mist(stopOpacities(dark.toJSON));

    expect(darkMist).toBeGreaterThan(0);
    expect(darkMist).toBeLessThan(lightMist);
  });
});
