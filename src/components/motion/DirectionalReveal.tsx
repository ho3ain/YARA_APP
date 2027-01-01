/**
 * DirectionalReveal — content that slides in from the side the reader came from.
 *
 * Used on Today: changing the day swaps a whole day's content, and a plain
 * re-render gives no sense of which way the calendar moved. The new content
 * enters from the left when the reader moved forward and from the right when
 * they moved back — the same axis the day strip itself travels on.
 *
 * Infrastructure (owns a shared value) → components/motion, per ui-audit.
 *
 * Contract:
 *  - Hosts remount it with a `key` per day/month, so "enter" is the whole
 *    animation; no exit choreography is needed and nothing animates after
 *    unmount. A remount IS a fresh mount — the entrance runs on every mount
 *    (the previous first-mount guard also swallowed every keyed remount,
 *    which made month/day changes jump abruptly with no animation at all).
 *  - Reduced motion resolves to duration 0: the content is simply there.
 *  - Opacity is part of the motion (state clarity), and the travel is short
 *    (20pt) so long lists never feel like they are being thrown around.
 */
import React, { useEffect } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import type { StyleProp, ViewStyle } from "react-native";

import { easingFor } from "@/src/lib/motion/easing";
import { useMotion } from "@/src/lib/motion/accessibility";

/** Travel of the entrance, logical points. Short on purpose. */
const TRAVEL = 20;

export type RevealDirection = "next" | "prev";

type Props = {
  direction: RevealDirection;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function DirectionalReveal({ direction, children, style }: Props) {
  const motion = useMotion();
  const progress = useSharedValue(0);

  // Every mount is an entrance: hosts key this component per day/month, so
  // a navigation remount must replay the slide+fade (see contract above).
  useEffect(() => {
    progress.value = 0;
    progress.value = withTiming(1, {
      duration: motion.duration("normal"),
      easing: easingFor("decelerate"),
    });
  }, [progress, motion, direction]);

  const animatedStyle = useAnimatedStyle(() => {
    // Forward in reading order arrives from the end side (left, in RTL)…
    const from = direction === "next" ? -TRAVEL : TRAVEL;
    return {
      opacity: progress.value,
      transform: [{ translateX: from * (1 - progress.value) }],
    };
  });

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}
