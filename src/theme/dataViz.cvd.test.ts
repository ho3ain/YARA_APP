/**
 * §42/A — the categorical chart palette is CVD-audited; these values are the
 * audit's OUTPUT (light theme): every pair ≥ ΔE 15 under Viénot-simulated
 * deuteranopia/protanopia/tritanopia AND ≥ 3:1 on white (WCAG 1.4.11).
 * Changing a slot must re-run the simulation, not just pick a nicer hue.
 * Re-audited 2026-10 for the deep-teal brand: brand[700] introduces no new
 * simulated collision (brand[500]/[600] collided with info under tritan).
 */
import { lightTheme } from "./light";

describe("dataViz palette (§42/A CVD audit lock)", () => {
  it("pins the audited light-theme ramp steps", () => {
    expect(lightTheme.colors.dataViz).toMatchObject({
      primary: "#174A46", // brand[700] — deep-teal brand step (2026-10 re-audit)
      accent: "#536F14", // accent[800] — was 700 (collided with success)
      success: "#6F9F45", // success[500]
      warning: "#8D6800", // warning[700] — was 600 (collided with danger)
      danger: "#D6455D", // error[500]
      info: "#39758A", // info[600] — was 500 (collided with primary under tritan)
    });
  });
});
