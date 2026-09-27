/**
 * Choreography hook (P5-57 — A-bucket) — the token-bound stagger API.
 *
 * Feature code picks an INDEX IN READING ORDER, never a number of
 * milliseconds: `delay={useStaggerDelay(2)}`. Reduced motion resolves every
 * delay to 0 so a choreographed entrance becomes a simultaneous one (P2 §57
 * — meaning never depends on the animation).
 */

import { motion as motionTokens } from "@/src/constants/motion";

import { useMotion } from "./accessibility";

export function useStaggerDelay(index: number): number {
  const motion = useMotion();
  if (motion.reduced) return 0;
  const { staggerBase, staggerStep, staggerCap } = motionTokens.choreography;
  return Math.min(staggerBase + staggerStep * Math.max(0, index), staggerCap);
}
