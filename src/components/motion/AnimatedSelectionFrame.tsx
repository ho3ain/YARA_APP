import React, { useEffect } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useMotion } from "@/src/lib/motion/accessibility";
import { easingFor } from "@/src/lib/motion/easing";

/** Selection ring animated with the same timing/easing as radio cards. */
export function AnimatedSelectionFrame({ selected, border, activeBorder, style, children }: { selected: boolean; border: string; activeBorder: string; style: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const motion = useMotion();
  const progress = useSharedValue(selected ? 1 : 0);
  const duration = motion.duration("normal");
  useEffect(() => { progress.value = withTiming(selected ? 1 : 0, { duration, easing: easingFor("standard") }); }, [selected, duration, progress]);
  const transition = useAnimatedStyle(() => ({ borderColor: interpolateColor(progress.value, [0, 1], [border, activeBorder]), transform: [{ scale: 0.96 + 0.04 * progress.value }] }));
  return <Animated.View style={[style, transition]}>{children}</Animated.View>;
}
