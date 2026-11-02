import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";
import {
  LEGACY_MEDICATION_ICONS,
  MEDICATION_COLORS,
  MEDICATION_SHAPE_GROUPS,
  MEDICATION_SHAPES,
  medicationAppearanceColor,
  medicationAppearanceFallbackInk,
  medicationAppearanceFill,
  medicationAppearanceIcon,
  medicationAppearanceInk,
  medicationAppearanceShape,
} from "./medicationAppearance";
import { MEDICATION_SHAPE_PATHS } from "./medicationShapePaths";

describe("medication visual identification", () => {
  it.each([
    ["TABLET", "Pill"],
    ["CAPSULE", "Pill"],
    ["INJECTION", "Syringe"],
    ["CREAM", "TubeLotion"],
    ["DROPS", "Droplet"],
    ["SPRAY", "SprayCan"],
    ["SYRUP", "FlaskConical"],
    [undefined, "Package"],
  ])(
    "uses the catalog form %s for its default %s fallback",
    (form, expected) => {
      expect(medicationAppearanceIcon(null, form)).toBe(expected);
    },
  );

  it("contains every reference choice exactly once in the correct group order", () => {
    expect(MEDICATION_SHAPE_GROUPS.map((group) => group.shapes.length)).toEqual(
      [9, 25, 3, 3, 3, 4, 5, 4],
    );
    expect(MEDICATION_SHAPES).toHaveLength(56);
    expect(new Set(MEDICATION_SHAPES.map((shape) => shape.id)).size).toBe(56);
    expect(Object.keys(MEDICATION_SHAPE_PATHS).sort()).toEqual(
      MEDICATION_SHAPES.map((shape) => shape.id).sort(),
    );
    expect(
      new Set(
        Object.values(MEDICATION_SHAPE_PATHS).map((shape) => shape.outline),
      ).size,
    ).toBe(56);
    for (const group of MEDICATION_SHAPE_GROUPS) {
      for (const shape of group.shapes) {
        expect(MEDICATION_SHAPE_PATHS[shape.id].group).toBe(group.id);
      }
    }
    expect(MEDICATION_COLORS).toHaveLength(22);
    expect(new Set(MEDICATION_COLORS.map((color) => color.id)).size).toBe(22);
    expect(MEDICATION_COLORS[0]).toMatchObject({ id: "no_color", hex: null });
    expect(MEDICATION_COLORS[1]).toMatchObject({ id: "white" });
    for (const id of [
      ...MEDICATION_SHAPES.map((shape) => shape.id),
      ...MEDICATION_COLORS.map((color) => color.id),
    ]) {
      expect(id.length).toBeLessThanOrEqual(32);
    }
  });

  it("contrasts both filled glyphs and unfilled legacy fallbacks in both themes", () => {
    function luminance(hex: string) {
      const [r, g, b] = [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    function ratio(a: string, b: string) {
      const values = [luminance(a), luminance(b)].sort((x, y) => x - y);
      return (values[1] + 0.05) / (values[0] + 0.05);
    }
    for (const theme of [lightTheme, darkTheme]) {
      for (const { id } of MEDICATION_COLORS) {
        expect(
          ratio(
            medicationAppearanceInk(theme, id),
            medicationAppearanceFill(theme, id),
          ),
        ).toBeGreaterThanOrEqual(3);
        expect(
          ratio(
            medicationAppearanceFallbackInk(theme, id),
            medicationAppearanceColor(theme, id),
          ),
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("resolves all saved shapes and preserves legacy/default fallbacks", () => {
    for (const shape of MEDICATION_SHAPES) {
      expect(medicationAppearanceShape(shape.id, "INJECTION")).toBe(shape.id);
      expect(
        MEDICATION_SHAPE_PATHS[shape.id].silhouette.length,
      ).toBeGreaterThan(10);
    }
    expect(LEGACY_MEDICATION_ICONS).toHaveLength(7);
    expect(medicationAppearanceIcon("Syringe", "TABLET")).toBe("Syringe");
    expect(medicationAppearanceShape("Syringe", "TABLET")).toBe(
      "injection_syringe",
    );
    expect(medicationAppearanceShape(null, "TABLET")).toBe("tablet_capsule");
    expect(medicationAppearanceIcon("unknown", "TABLET")).toBe("Pill");
    expect(medicationAppearanceColor(lightTheme, "sky")).toBe(
      lightTheme.colors.avatar.sky,
    );
    expect(medicationAppearanceColor(darkTheme, "unknown")).toBe(
      darkTheme.colors.avatar.mint,
    );
    expect(medicationAppearanceColor(lightTheme, null)).toBe(
      lightTheme.colors.avatar.mint,
    );
    expect(medicationAppearanceFill(lightTheme, "no_color")).toBe("#FFFFFF");
    expect(medicationAppearanceFill(lightTheme, "orange")).toBe("#FFAD00");
    expect(medicationAppearanceInk(lightTheme, "graphite")).toBe("#F8F8F8");
    expect(medicationAppearanceInk(lightTheme, "white")).toBe("#1A1A1A");
  });
});
