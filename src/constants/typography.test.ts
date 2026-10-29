import { fontFamilies, fontWeights, typography } from "./typography";

/**
 * P0-4 regression guard — pins the approved YARA typography specification
 * (P0 spec §22-§25) so no future edit silently drifts the ramp.
 *
 *   Display XL 40/52·600   Display 32/42·600
 *   H1 28/38·600  H2 24/34·600  H3 20/30·600  H4 18/28·600
 *   Body XL 18/28·400  Body 16/26·400  Body Small 14/22·400
 *   Label 14/22·500  Label Small 13/20·500
 *   Caption 12/18·400  (Caption Strong rides label.sm 12/18·500)
 *   Metric XL 32/42·600  Metric 28/38·600  Metric Small 22/32·600
 */
describe("P0 typography spec — pinned values", () => {
  it("uses Vazirmatn (Persian) + Inter (Latin) + System only — Estedad is retired", () => {
    expect(fontFamilies.persian).toBe("Vazirmatn");
    expect(fontFamilies.english).toBe("Inter");
    expect(fontFamilies.system).toBe("System");
    // The app's Persian face is a design-system decision, not a per-screen one:
    // no second Persian family may sneak back into the registry.
    expect(JSON.stringify(fontFamilies)).not.toContain("Estedad");
  });

  it("exposes exactly the four production weights", () => {
    expect(fontWeights).toEqual({
      regular: "400",
      medium: "500",
      semibold: "600",
      bold: "700",
    });
  });

  const expected = {
    display: {
      lg: { fontSize: 40, lineHeight: 52, fontWeight: "600" },
      md: { fontSize: 32, lineHeight: 42, fontWeight: "600" },
    },
    heading: {
      xl: { fontSize: 28, lineHeight: 38, fontWeight: "600" },
      lg: { fontSize: 24, lineHeight: 34, fontWeight: "600" },
      md: { fontSize: 20, lineHeight: 30, fontWeight: "600" },
      sm: { fontSize: 18, lineHeight: 28, fontWeight: "600" },
    },
    body: {
      lg: { fontSize: 18, lineHeight: 28, fontWeight: "400" },
      md: { fontSize: 16, lineHeight: 26, fontWeight: "400" },
      sm: { fontSize: 14, lineHeight: 22, fontWeight: "400" },
    },
    label: {
      lg: { fontSize: 14, lineHeight: 22, fontWeight: "500" },
      md: { fontSize: 13, lineHeight: 20, fontWeight: "500" },
      sm: { fontSize: 12, lineHeight: 18, fontWeight: "500" },
    },
    caption: {
      md: { fontSize: 12, lineHeight: 18, fontWeight: "400" },
      sm: { fontSize: 11, lineHeight: 16, fontWeight: "400" },
    },
    metric: {
      xl: { fontSize: 32, lineHeight: 42, fontWeight: "600" },
      lg: { fontSize: 28, lineHeight: 38, fontWeight: "600" },
      md: { fontSize: 22, lineHeight: 32, fontWeight: "600" },
    },
  } as const;

  it("display ramp matches the spec", () => {
    expect(typography.display).toEqual(expected.display);
  });

  it("heading ramp matches the spec", () => {
    expect(typography.heading).toEqual(expected.heading);
  });

  it("body ramp matches the spec", () => {
    expect(typography.body).toEqual(expected.body);
  });

  it("label ramp matches the spec", () => {
    expect(typography.label).toEqual(expected.label);
  });

  it("caption ramp matches the spec", () => {
    expect(typography.caption).toEqual(expected.caption);
  });

  it("metric ramp matches the spec", () => {
    expect(typography.metric).toEqual(expected.metric);
  });

  it("keeps Persian tracking at zero — no letterSpacing anywhere in the ramp", () => {
    const flat = JSON.stringify(typography);
    expect(flat).not.toContain("letterSpacing");
  });
});
