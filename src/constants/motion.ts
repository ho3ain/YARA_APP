/**
 * Motion Tokens v2 (P2-12) — the ONE source of raw motion numbers.
 *
 * Ownership chain (P2 §4): tokens → lib/motion (easing/transitions) →
 * motion primitives (components/motion) → components → screens. Screens and
 * feature components must never hardcode a duration/damping/stiffness — the
 * ui-audit guardrail `raw-motion` enforces it. Infrastructure (this file,
 * lib/motion, components/motion, ui/Sheet) may hold raw values.
 *
 * Every animation belongs to one CATEGORY (P2 §13):
 *   feedback    — a response to the user's own action (press, toggle)
 *   transition  — a surface appearing/disappearing in place (sheet, banner)
 *   navigation  — hierarchy movement (native stack defaults — untouched)
 *   gesture     — direct manipulation following the finger (sheet drag)
 *   loading     — repeated placeholder motion (skeleton pulse)
 *   emphasis    — drawing attention to a state change (rare)
 *   celebration — success confirmation (used sparingly in a health app)
 * If an animation cannot be classified, it must not exist (P2 §13).
 *
 * YARA's motion personality (P2 §48): calm, precise, responsive, human,
 * trustworthy, premium — a health product, never playful or game-like.
 */

export const motion = {
  /**
   * Duration scale (ms). YARA's own existing language (P0) is the base:
   * fast 150 / normal 250 / slow 350 — kept EXACTLY. `instant` and
   * `emphasized` were added by P2 for full-surface entrances (sheets).
   */
  duration: {
    /** Reduced-motion target and true state flips — no visible animation. */
    instant: 0,
    /** Touch feedback, control state flips. */
    fast: 150,
    /** Default element transition (fades, small slides). */
    normal: 250,
    /** Full-surface transitions (sheet enter/exit). */
    emphasized: 400,
    /** Large deliberate movement (rare — celebratory/revealing moments). */
    slow: 600,
  },

  /**
   * P0 compatibility aliases — `theme.motion.fast/normal/slow` existed in P0
   * and displayPresets zeroes them under reduced motion. They mirror their
   * v2 namesakes exactly (P0's `slow: 350` had zero consumers — retuned to
   * 600 as part of the v2 scale).
   */
  fast: 150,
  normal: 250,
  slow: 600,

  /**
   * Easing curves as cubic-bezier [x1, y1, x2, y2] tokens (P2 §10).
   * Selected for a calm product: no dramatic overshoot in curves — springs
   * below own the (restrained) physical feel.
   */
  easing: {
    /** Default for symmetric enter/exit and in-place fades. */
    standard: [0.2, 0, 0, 1] as const,
    /** Entrances: quick start, gentle settle. */
    decelerate: [0.05, 0.7, 0.1, 1] as const,
    /** Exits: gentle start, decisive leave. */
    accelerate: [0.3, 0, 0.8, 0.15] as const,
  },

  /**
   * Named spring personalities (P2 §11) — `withSpring` config.
   * All are near/over-critically damped: confident settling, NO bounce.
   * YARA is a health application (P2 §11) — exaggeration is forbidden.
   */
  spring: {
    // ζ = damping / (2·√(stiffness·mass)) ≈ 1 for every personality:
    // critically damped — the fastest settle with ZERO overshoot. A health
    // product never bounces (P2 §11); "energy" differs only in stiffness.
    /** Long travels settling into place (sheet drag release). */
    gentle: { damping: 31, stiffness: 240, mass: 1 } as const,
    /** Default component-level spring (small surfaces, chip-like motion). */
    responsive: { damping: 38, stiffness: 360, mass: 1 } as const,
    /** Tightest control feedback — same no-overshoot guarantee. */
    snappy: { damping: 44, stiffness: 480, mass: 1 } as const,
  },

  /**
   * Press interaction (P1 contract — unchanged). `pressed.opacity` is THE
   * canonical touch feedback; `scale` exists for the few surfaces where a
   * physical cue helps (AnimatedPressable `scaleOnPress`) and is suppressed
   * under reduced motion by displayPresets (scale → 1).
   */
  pressed: {
    opacity: 0.7,
    scale: 0.98,
  },

  /**
   * Choreography (P5-57 — A-bucket): the stagger vocabulary for multi-element
   * entrances. A screen enters as ONE composition — elements appear in
   * reading order with a fixed step, never at random delays. Consumers never
   * hardcode these numbers: `useStaggerDelay(index)` (lib/motion) resolves
   * them, and reduced motion collapses every delay to 0 (simultaneous
   * entrance, P2 §57).
   */
  choreography: {
    /** Delay before the first element after its parent committed. */
    staggerBase: 60,
    /** Additional delay per subsequent element in reading order. */
    staggerStep: 70,
    /** Hard cap — beyond ~4 elements the tail must not feel slow. */
    staggerCap: 240,
  },

  /** Sheet drag thresholds (gesture category — P2 §31). */
  gesture: {
    /** Downward travel (px) past which a release dismisses the sheet. */
    sheetDismissDistance: 120,
    /** Release velocity (px/s) past which a release dismisses the sheet. */
    sheetDismissVelocity: 900,
    /** Vertical px the finger must travel before a sheet pan activates. */
    sheetPanActivation: 16,
    /** Horizontal px that cancels a vertical sheet pan (row swipes win). */
    sheetPanHorizontalFail: 24,
  },
} as const;

export type Motion = typeof motion;

export type DurationName = keyof typeof motion.duration;
export type EasingName = keyof typeof motion.easing;
export type SpringName = keyof typeof motion.spring;
