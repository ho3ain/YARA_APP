/**
 * P5-35 — token contrast gates (the P4 real math, made permanent).
 *
 * Every gate here is computed from the ACTUAL hex values the themes resolve
 * to (constants → semantic layer), not from documentation claims:
 *   - text pairs          ≥ 4.5:1  (WCAG 1.4.3 — `text.disabled` is the
 *                                    documented, deliberate exemption P0/P4)
 *   - chart series        ≥ 3:1    (WCAG 1.4.11 meaningful graphics)
 * A token change that regresses contrast fails the suite — no re-audit
 * required to catch it.
 */

import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";

function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const channel = (i: number) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function resolve(hex: string): string {
  // At runtime the semantic layers already carry resolved hex values — the
  // math therefore reads EXACTLY what ships, through the theme objects.
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) throw new Error(`unexpected color value: ${hex}`);
  return hex;
}

type NamedPair = { name: string; fg: string; bg: string; ratio: number };

function textPairs(theme: typeof lightTheme): NamedPair[] {
  const surfaces = [
    theme.colors.background.primary,
    theme.colors.background.surface,
    theme.colors.background.secondary,
  ];
  const pairs: NamedPair[] = [];
  // `text.inverse` never sits on surfaces — it labels filled action buttons.
  for (const key of ["primary", "secondary", "tertiary"] as const) {
    const fg = resolve(theme.colors.text[key]);
    for (const bg of surfaces) {
      pairs.push({ name: `text.${key}`, fg, bg, ratio: contrastRatio(fg, bg) });
    }
  }
  // The REAL inverse usage: button labels on the primary action fill.
  pairs.push({
    name: "text.inverse on action.primary",
    fg: resolve(theme.colors.text.inverse),
    bg: resolve(theme.colors.action.primary),
    ratio: 0,
  });
  pairs[pairs.length - 1].ratio = contrastRatio(
    pairs[pairs.length - 1].fg,
    pairs[pairs.length - 1].bg,
  );
  for (const key of ["successText", "warningText", "errorText", "infoText"] as const) {
    const fg = resolve(theme.colors.status[key]);
    for (const bg of surfaces.slice(0, 2)) {
      pairs.push({ name: `status.${key}`, fg, bg, ratio: contrastRatio(fg, bg) });
    }
  }
  return pairs;
}

describe("token contrast gates (P4 math, P5 permanence)", () => {
  it.each([
    ["light", lightTheme],
    ["dark", darkTheme],
  ])("%s: every text pair is ≥ 4.5:1 (disabled documented-exempt)", (_name, theme) => {
    const failing = textPairs(theme).filter((p) => p.ratio < 4.5);
    expect(failing).toEqual([]);
  });

  it.each([
    ["light", lightTheme],
    ["dark", darkTheme],
  ])("%s: gradient header bands keep their content ≥ 3:1 on both stops", (_name, theme) => {
    // A band only ever carries the centred title (20pt/700) and 24pt icons —
    // both WCAG "large"/non-text, whose threshold is 3:1. The gate is set to
    // exactly that and no lower: the bands carry no small text by design, and a
    // paler band that drops under 3:1 does not ship.
    const failing: string[] = [];
    for (const tone of ["primary", "secondary"] as const) {
      const band = theme.colors.header[tone];
      for (const stop of [band.from, band.to]) {
        const ratio = contrastRatio(resolve(band.foreground), resolve(stop));
        if (ratio < 3) failing.push(`${tone} on ${stop} = ${ratio.toFixed(2)}`);
      }
    }
    expect(failing).toEqual([]);
  });

  it.each([
    ["light", lightTheme],
    ["dark", darkTheme],
  ])("%s: every chart series is ≥ 3:1 on the card surface (WCAG 1.4.11)", (_name, theme) => {
    const surface = theme.colors.background.surface;
    const series = ["primary", "accent", "success", "warning", "danger", "info"] as const;
    const failing = series
      .map((key) => {
        const fg = resolve(theme.colors.dataViz[key]);
        return { key, fg, ratio: contrastRatio(fg, surface) };
      })
      .filter((s) => s.ratio < 3);
    expect(failing).toEqual([]);
  });
});
