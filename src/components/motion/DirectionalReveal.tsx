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
 *  - Hosts remount it with a `key` per day, so "enter" is the whole animation;
 *    no exit choreography is needed and nothing animates after unmount.
 *  - Reduced motion resolves to duration 0: the content is simply there.
 *  - Opacity is part of the motion (state clarity), and the travel is short
 *    (12pt) so long lists never feel like they are being thrown around.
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
const TRAVEL = 12;

export type RevealDirection = "next" | "prev";

type Props = {
  direction: RevealDirection;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function DirectionalReveal({ direction, children, style }: Props) {
  const motion = useMotion();
  const isFirstMount = React.useRef(true);
  const progress = useSharedValue(1);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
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
