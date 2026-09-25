import { motion } from "./motion";
import { applyDisplayPresets } from "@/src/theme/displayPresets";
import { lightTheme } from "@/src/theme/light";

/**
 * Motion Tokens v2 (P2-12) — behavioral contracts, not numbers-snapshot:
 * the scale must be ordered and complete, springs must be non-bouncy and
 * ordered by energy, and the reduce-motion mapping must zero EVERY duration
 * while preserving pressed opacity (state clarity, P2 §12).
 */

const BASE: Parameters<typeof applyDisplayPresets>[1] = {
  yaraTheme: "classic",
  reduceMotion: false,
  highContrast: false,
  largeTouchTargets: false,
};

describe("motion tokens v2 — scale integrity", () => {
  it("exposes the full semantic duration scale in ascending order", () => {
    const { instant, fast, normal, emphasized, slow } = motion.duration;
    expect(instant).toBe(0);
    expect(fast).toBeLessThan(normal);
    expect(normal).toBeLessThan(emphasized);
    expect(emphasized).toBeLessThan(slow);
  });

  it("keeps the P0 aliases in sync with the duration scale", () => {
    expect(motion.fast).toBe(motion.duration.fast);
    expect(motion.normal).toBe(motion.duration.normal);
    expect(motion.slow).toBe(motion.duration.slow);
  });

  it("keeps the P1 pressed contract intact", () => {
    expect(motion.pressed.opacity).toBeGreaterThan(0);
    expect(motion.pressed.opacity).toBeLessThan(1);
    expect(motion.pressed.scale).toBeLessThan(1);
  });

  it("orders spring personalities by energy — all near-critically damped (no bounce)", () => {
    const { gentle, responsive, snappy } = motion.spring;
    expect(gentle.stiffness).toBeLessThan(responsive.stiffness);
    expect(responsive.stiffness).toBeLessThan(snappy.stiffness);
    // No oscillation: damping ≥ critical damping 2·√(k·m) ⇒ ζ ≥ 1
    // (health product: calm, confident settling — P2 §11).
    for (const spring of [gentle, responsive, snappy]) {
      expect(spring.mass).toBe(1);
      const critical = 2 * Math.sqrt(spring.stiffness * spring.mass);
      expect(spring.damping).toBeGreaterThanOrEqual(critical - 0.5);
    }
  });
});

describe("motion × reduced motion (P2 §12)", () => {
  it("zeroes EVERY duration under reduce-motion — including the v2 keys", () => {
    const theme = applyDisplayPresets(lightTheme, { ...BASE, reduceMotion: true });
    for (const value of Object.values(theme.motion.duration)) {
      expect(value).toBe(0);
    }
    expect(theme.motion.normal).toBe(0);
  });

  it("suppresses pressed scale but preserves pressed opacity (state clarity)", () => {
    const theme = applyDisplayPresets(lightTheme, { ...BASE, reduceMotion: true });
    expect(theme.motion.pressed.scale).toBe(1);
    expect(theme.motion.pressed.opacity).toBe(motion.pressed.opacity);
  });

  it("leaves the theme untouched when reduce-motion is off", () => {
    const theme = applyDisplayPresets(lightTheme, BASE);
    expect(theme.motion.duration.normal).toBe(motion.duration.normal);
    expect(theme.motion.duration.emphasized).toBe(motion.duration.emphasized);
  });
});

describe("gesture thresholds (P2 §31)", () => {
  it("defines a dismiss distance that is deliberate but not sticky", () => {
    expect(motion.gesture.sheetDismissDistance).toBeGreaterThanOrEqual(80);
    expect(motion.gesture.sheetDismissDistance).toBeLessThanOrEqual(160);
    expect(motion.gesture.sheetDismissVelocity).toBeGreaterThan(500);
  });
});
