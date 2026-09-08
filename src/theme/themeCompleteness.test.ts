/**
 * Theme completeness — light and dark must expose the exact same semantic
 * token surface (Phase 2 guardrail): a role that exists in one mode but not
 * the other is a broken component waiting for a device theme change.
 */

import { darkTheme } from "./dark";
import { lightTheme } from "./light";

function shape(obj: unknown, path = ""): string[] {
  if (obj === null || typeof obj !== "object") return [path];
  return Object.entries(obj as Record<string, unknown>).flatMap(([key, value]) =>
    shape(value, path ? `${path}.${key}` : key),
  );
}

describe("semantic theme completeness", () => {
  it("light and dark expose identical token paths", () => {
    expect(shape(lightTheme).sort()).toEqual(shape(darkTheme).sort());
  });

  it("exposes the Phase 2 namespaces (dataViz, overlay, primaryFaint, borders)", () => {
    for (const theme of [lightTheme, darkTheme]) {
      expect(theme.colors.dataViz).toMatchObject({
        primary: expect.any(String),
        accent: expect.any(String),
        success: expect.any(String),
        warning: expect.any(String),
        danger: expect.any(String),
        info: expect.any(String),
      });
      expect(theme.colors.overlay.backdrop).toMatch(/^rgba\(/);
      expect(theme.colors.action.primaryFaint).toMatch(/^rgba\(/);
      expect(theme.borders).toMatchObject({ thin: expect.any(Number), medium: expect.any(Number), thick: expect.any(Number) });
    }
  });

  it("dataViz values differ per mode (categorical contrast is appearance-aware)", () => {
    expect(lightTheme.colors.dataViz.primary).not.toBe(darkTheme.colors.dataViz.primary);
  });

  it("health status roles exist in both modes", () => {
    for (const theme of [lightTheme, darkTheme]) {
      for (const role of ["taken", "upcoming", "missed", "pending", "expiringSoon"] as const) {
        expect(theme.colors.status[role]).toEqual(expect.any(String));
      }
    }
  });
});
