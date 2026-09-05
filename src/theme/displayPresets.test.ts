import { applyDisplayPresets } from "./displayPresets";
import { lightTheme } from "./light";

/**
 * A preset has to reach the whole app, so it is applied to the theme object that
 * every component already reads — not to a settings screen's local styles.
 * These assertions are what "applies everywhere" means concretely.
 */
const BASE: Parameters<typeof applyDisplayPresets>[1] = {
  yaraTheme: "classic",
  reduceMotion: false,
  highContrast: false,
  largeTouchTargets: false,
};

function fontSize(theme: ReturnType<typeof applyDisplayPresets>) {
  const ramp = theme.typography as unknown as Record<
    string,
    Record<string, { fontSize: number }>
  >;
  return ramp.body?.md?.fontSize ?? ramp.bodyMd?.fontSize ?? 0;
}

describe("applyDisplayPresets", () => {
  it("leaves the design system untouched with no preference on", () => {
    const theme = applyDisplayPresets(lightTheme, BASE);
    expect(fontSize(theme)).toBe(fontSize(lightTheme as never));
  });

  it("raises the type ramp and the touch targets for the senior preset", () => {
    const theme = applyDisplayPresets(lightTheme, { ...BASE, yaraTheme: "senior" });
    expect(fontSize(theme)).toBeGreaterThan(fontSize(lightTheme as never));
    expect(theme.accessibility.touchTarget).toBeGreaterThanOrEqual(56);
    expect(theme.accessibility.minReadableFontSize).toBeGreaterThanOrEqual(14);
  });

  it("enlarges touch targets on their own, without resizing text", () => {
    const theme = applyDisplayPresets(lightTheme, {
      ...BASE,
      largeTouchTargets: true,
    });
    expect(fontSize(theme)).toBe(fontSize(lightTheme as never));
    expect(theme.accessibility.touchTarget).toBe(52);
  });

  it("changes the palette for high contrast instead of only flagging it", () => {
    const plain = applyDisplayPresets(lightTheme, BASE);
    const contrast = applyDisplayPresets(lightTheme, {
      ...BASE,
      highContrast: true,
    });
    expect(JSON.stringify(contrast.colors.text)).not.toBe(
      JSON.stringify(plain.colors.text),
    );
  });

  it("collapses motion when the user asks to reduce it", () => {
    const plain = applyDisplayPresets(lightTheme, BASE);
    const still = applyDisplayPresets(lightTheme, { ...BASE, reduceMotion: true });
    expect(JSON.stringify(still.motion)).not.toBe(JSON.stringify(plain.motion));
  });
});
