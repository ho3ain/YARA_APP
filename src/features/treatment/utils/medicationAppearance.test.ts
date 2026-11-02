import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";
import { medicationAppearanceColor, medicationAppearanceIcon } from "./medicationAppearance";

describe("medication visual identification", () => {
  it.each([
    ["TABLET", "Pill"], ["CAPSULE", "Pill"], ["INJECTION", "Syringe"],
    ["CREAM", "TubeLotion"], ["DROPS", "Droplet"], ["SPRAY", "SprayCan"],
    ["SYRUP", "FlaskConical"], [undefined, "Package"],
  ])("uses the catalog form %s for its default %s icon", (form, expected) => {
    expect(medicationAppearanceIcon(null, form)).toBe(expected);
  });
  it("gives the saved choice priority and ignores unknown tokens", () => {
    expect(medicationAppearanceIcon("Syringe", "TABLET")).toBe("Syringe");
    expect(medicationAppearanceIcon("unknown", "TABLET")).toBe("Pill");
    expect(medicationAppearanceColor(lightTheme, "sky")).toBe(lightTheme.colors.avatar.sky);
    expect(medicationAppearanceColor(darkTheme, "unknown")).toBe(darkTheme.colors.avatar.mint);
  });
});
