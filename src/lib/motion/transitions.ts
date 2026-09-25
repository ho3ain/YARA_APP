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
  withTiming,
  type EntryAnimationsValues,
  type EntryExitAnimationFunction,
  type IEntryExitAnimationBuilder,
} from "react-native-reanimated";

/** What the `entering`/`exiting` props actually accept. */
export type EnterExitAnimation = IEntryExitAnimationBuilder | EntryExitAnimationFunction;

import { easingFor } from "./easing";

export type EnterPreset = "fade" | "fadeUp" | "none";
export type ExitPreset = "fade" | "none";

type PresetDeps = {
  duration: number;
  reduced: boolean;
};

/** `fadeUp` — a calm 16dp rise while fading in (entry worklet). */
function fadeInUp(durationMs: number): EntryExitAnimationFunction {
  return (_values: EntryAnimationsValues) => {
    "worklet";
    const config = { duration: durationMs, easing: easingFor("decelerate") };
    return {
      initialValues: { opacity: 0, transform: [{ translateY: 16 }] },
      animations: {
        opacity: withTiming(1, config),
        transform: [{ translateY: withTiming(0, config) }],
      },
    };
  };
}

export function enterPreset(
  preset: EnterPreset,
  { duration, reduced }: PresetDeps,
): EnterExitAnimation | undefined {
  if (preset === "none") return undefined;
  const d = reduced ? 0 : duration;
  switch (preset) {
    case "fadeUp":
      return d === 0 ? FadeIn.duration(0) : fadeInUp(d);
    default:
      return FadeIn.duration(d).easing(easingFor("standard"));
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
