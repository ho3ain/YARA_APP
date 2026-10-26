/**
 * Easing factory (P2-11) — converts the cubic-bezier tokens in
 * constants/motion.ts into Reanimated `Easing` functions.
 *
 * Consumers should import `easingFor(name)` — never construct curves inline
 * (guardrail: raw-motion). Infrastructure only.
 */

import { Easing } from "react-native-reanimated";

import { motion, type EasingName } from "@/src/constants/motion";

export const easingFns = {
  standard: Easing.bezier(...motion.easing.standard),
  decelerate: Easing.bezier(...motion.easing.decelerate),
  accelerate: Easing.bezier(...motion.easing.accelerate),
  linear: Easing.linear,
} as const;

export type EasingFn = (typeof easingFns)[EasingName];

export function easingFor(name: EasingName): EasingFn {
  // Worklet-safe selector: layout-animation and gesture worklets may run on
  // the UI runtime, where calling an ordinary JS function throws
  // "Tried to synchronously call a Remote Function". The returned values are
  // Reanimated's own easing worklets/factories, so they are UI-safe to pass
  // through once selected.
  "worklet";
  return easingFns[name];
}
