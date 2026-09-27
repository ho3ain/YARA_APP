/**
 * AnimatedView (P2-11) — the canonical enter/exit primitive for in-place
 * surface transitions (transition category, P2 §13).
 *
 * Consumers pick a NAME (`enter="fadeUp"`), never a number (P2 §44).
 * Reduced motion resolves to duration 0: content appears/disappears
 * instantly and correctly — never half-rendered (P2 §57).
 *
 * Ownership/lifecycle (P2 §8): every animation is component-local; Reanimated
 * owns the mount/unmount animation lifecycle (entering/exiting) so nothing
 * keeps running after unmount.
 */

import React from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, {
  type EntryExitAnimationFunction,
} from "react-native-reanimated";

import { useMotion } from "@/src/lib/motion/accessibility";
import {
  enterPreset,
  exitPreset,
  type EnterPreset,
  type ExitPreset,
} from "@/src/lib/motion/transitions";
import type { DurationName } from "@/src/constants/motion";

type AnimatedViewProps = {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Entrance family. Default: "fade". */
  enter?: EnterPreset;
  /** Exit family. Default: "fade". */
  exit?: ExitPreset;
  /** Duration token name. Default: "normal". */
  duration?: DurationName;
  /** Entrance delay in ms — ALWAYS from `useStaggerDelay(index)` (P5-57). */
  delay?: number;
  /** When false the children are not rendered at all (simple toggle). */
  visible?: boolean;
};

export function AnimatedView({
  children,
  style,
  enter = "fade",
  exit = "fade",
  duration: durationName = "normal",
  delay = 0,
  visible = true,
}: AnimatedViewProps) {
  const motion = useMotion();

  const entering = enterPreset(enter, {
    duration: motion.duration(durationName),
    reduced: motion.reduced,
    delayMs: delay,
  });
  const exiting = exitPreset(exit, {
    duration: motion.duration(durationName),
    reduced: motion.reduced,
  });

  if (!visible) return null;

  return (
    <Animated.View
      style={style}
      entering={entering as EntryExitAnimationFunction | undefined}
      exiting={exiting as EntryExitAnimationFunction | undefined}
    >
      {children}
    </Animated.View>
  );
}
