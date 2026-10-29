/**
 * RotatingChevron — the accordion's disclosure indicator.
 *
 * One glyph rotating 0°↔180° instead of two icons swapping: swapping pops, a
 * rotation reads as the same object changing state, which is what a disclosure
 * means. Rotation direction is mirrored for RTL so the chevron turns toward the
 * side the content opens from.
 *
 * Infrastructure (own shared value) → components/motion, per ui-audit.
 */
import React, { useEffect } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { I18nManager, type ColorValue } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { easingFor } from "@/src/lib/motion/easing";
import { useMotion } from "@/src/lib/motion/accessibility";

type Props = {
  expanded: boolean;
  size?: number;
  color?: ColorValue;
};

export function RotatingChevron({ expanded, size = 16, color }: Props) {
  const motion = useMotion();
  const isRTL = I18nManager.getConstants().isRTL === true;
  // `useMotion()` returns a new object each render — the effect depends on the
  // resolved duration, otherwise it would restart the animation every render.
  const duration = motion.duration("fast");

  const rotation = useSharedValue(expanded ? 180 : 0);

  useEffect(() => {
    rotation.value = withTiming(expanded ? 180 : 0, {
      duration,
      easing: easingFor("standard"),
    });
  }, [expanded, duration, rotation]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${isRTL ? -rotation.value : rotation.value}deg` }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <AppIcon name="ChevronDown" size={size} color={color} />
    </Animated.View>
  );
}
