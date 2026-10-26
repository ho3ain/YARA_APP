/**
 * Semantic transition presets (P2-16 taxonomy — transition category).
 *
 * Named entrance/exit families used by the motion primitives (AnimatedView,
 * ui/Sheet). Every preset answers: what moves, how far, how fast — consumers
 * pick a NAME, never a number (P2 §44).
 *
 * Reduced motion: presets resolve to duration 0 — content appears/disappears
 * instantly and correctly (never half-rendered, P2 §57).
 */

import {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
  withDelay,
  withSpring,
  withTiming,
  type EntryAnimationsValues,
  type EntryExitAnimationFunction,
  type IEntryExitAnimationBuilder,
} from "react-native-reanimated";

import { easingFor } from "./easing";

/** What the `entering`/`exiting` props actually accept. */
export type EnterExitAnimation = IEntryExitAnimationBuilder | EntryExitAnimationFunction;

export type EnterPreset = "fade" | "fadeUp" | "pop" | "none";
export type ExitPreset = "fade" | "none";

type PresetDeps = {
  duration: number;
  reduced: boolean;
  /** Choreography delay (P5-57) — resolved from tokens by the caller. */
  delayMs?: number;
};

/** `pop` — a restrained scale-settle for confirmation glyphs (§18/A). */
function popIn(durationMs: number, delayMs = 0): EntryExitAnimationFunction {
  // Resolve the easing on the JS runtime before creating the entry worklet.
  // The worklet captures the Reanimated easing value itself; it must never
  // call a JS selector such as easingFor() on the UI runtime.
  const easing = easingFor("decelerate");
  return (_values: EntryAnimationsValues) => {
    "worklet";
    const config = { duration: durationMs, easing };
    return {
      initialValues: { opacity: 0, transform: [{ scale: 0.8 }] },
      animations: {
        opacity: withDelay(delayMs, withTiming(1, config)),
        transform: [
          { scale: withDelay(delayMs, withSpring(1, { damping: 44, stiffness: 480, mass: 1 })) },
        ],
      },
    };
  };
}

/** `fadeUp` — a calm 16dp rise while fading in (entry worklet). */
function fadeInUp(durationMs: number, delayMs = 0): EntryExitAnimationFunction {
  // Same JS→UI handoff as popIn: select the easing here, capture the value.
  const easing = easingFor("decelerate");
  return (_values: EntryAnimationsValues) => {
    "worklet";
    const config = { duration: durationMs, easing };
    // withDelay is the Reanimated-blessed stagger primitive: the whole entry
    // (opacity + rise) starts together, delayed as one unit.
    return {
      initialValues: { opacity: 0, transform: [{ translateY: 16 }] },
      animations: {
        opacity: withDelay(delayMs, withTiming(1, config)),
        transform: [{ translateY: withDelay(delayMs, withTiming(0, config)) }],
      },
    };
  };
}

export function enterPreset(
  preset: EnterPreset,
  { duration, reduced, delayMs = 0 }: PresetDeps,
): EnterExitAnimation | undefined {
  if (preset === "none") return undefined;
  // Choreography collapses with reduced motion: everything enters at once.
  const d = reduced ? 0 : duration;
  const wait = reduced ? 0 : delayMs;
  switch (preset) {
    case "fadeUp":
      return d === 0 && wait === 0
        ? FadeIn.duration(0)
        : fadeInUp(d, wait);
    case "pop":
      return d === 0 && wait === 0
        ? FadeIn.duration(0)
        : popIn(d, wait);
    default:
      return FadeIn.duration(d)
        .delay(wait)
        .easing(easingFor("standard"));
  }
}

export function exitPreset(
  preset: ExitPreset,
  { duration, reduced }: PresetDeps,
): EnterExitAnimation | undefined {
  if (preset === "none") return undefined;
  const d = reduced ? 0 : duration;
  return FadeOut.duration(d).easing(easingFor("accelerate"));
}

/** Slide-in-from-bottom used by the canonical Sheet (transition category). */
export function sheetEnter(
  durationMs: number,
  reduced: boolean,
): EnterExitAnimation | undefined {
  if (reduced) return undefined;
  return SlideInDown.duration(durationMs).easing(easingFor("decelerate"));
}

export function sheetExit(
  durationMs: number,
  reduced: boolean,
): EnterExitAnimation | undefined {
  if (reduced) return undefined;
  return SlideOutDown.duration(durationMs).easing(easingFor("accelerate"));
}
