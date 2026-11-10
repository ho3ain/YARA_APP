import React, { useEffect } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useMotion } from "@/src/lib/motion/accessibility";
import { easingFor } from "@/src/lib/motion/easing";
/** Calm state feedback without changing layout; all timing respects reduced motion. */
export function AnimatedStateSurface({
  active,
  inactiveColor,
  activeColor,
  style,
  children,
  emphasizeShadow = false,
}: {
  active: boolean;
  inactiveColor: string;
  activeColor: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  emphasizeShadow?: boolean;
}) {
  const motion = useMotion();
  const duration = motion.reduced ? 0 : motion.duration("normal");
  const progress = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    progress.value = withTiming(active ? 1 : 0, {
      duration,
      easing: easingFor("standard"),
    });
  }, [active, duration, progress]);
  const transition = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      [inactiveColor, activeColor],
    ),
    ...(emphasizeShadow ? { shadowOpacity: 0.04 + progress.value * 0.06 } : {}),
  }));
  return <Animated.View style={[style, transition]}>{children}</Animated.View>;
}
