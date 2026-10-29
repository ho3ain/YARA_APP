/**
 * Collapse — the canonical expand/collapse surface (accordion body).
 *
 * Lives in components/motion for the same reason SwipeActionRow does: it owns
 * a shared value, so it is infrastructure, and features compose it instead of
 * importing Reanimated themselves (ui-audit `raw-reanimated`).
 *
 * Contract:
 *  - The height is measured, never guessed: the wrapper animates from 0 to the
 *    child's real height, so long Persian labels and Dynamic Type cannot clip.
 *  - The child stays mounted so a collapse can animate its real content away
 *    and a re-open starts from the height it already knows (no measure pop).
 *    A hidden body is inert: clipped, untouchable and out of the a11y tree.
 *  - Reduced motion collapses to duration 0 (token-driven via useMotion) — the
 *    content is either fully there or fully gone, never half-rendered.
 *  - Collapsed content is removed from the accessibility tree and stops
 *    receiving touches: an invisible button is not a button.
 */
import React, { useCallback, useEffect, useState } from "react";
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { easingFor } from "@/src/lib/motion/easing";
import { useMotion } from "@/src/lib/motion/accessibility";

type Props = {
  expanded: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Collapse({ expanded, children, style }: Props) {
  const motion = useMotion();
  const duration = motion.duration("normal");

  const progress = useSharedValue(expanded ? 1 : 0);
  const [contentHeight, setContentHeight] = useState(0);

  useEffect(() => {
    progress.value = withTiming(expanded ? 1 : 0, {
      duration,
      easing: easingFor("standard"),
    });
  }, [expanded, duration, progress]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    // Ignore sub-pixel noise so measuring cannot loop through setState.
    setContentHeight((prev) => (Math.abs(prev - next) > 1 ? next : prev));
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    // Until the first measurement the height stays `auto`: a section that is
    // open on mount (medication, on the hub) must be fully visible on frame
    // one instead of flashing through a 0-height clip.
    height: contentHeight > 0 ? contentHeight * progress.value : undefined,
    // The body settles in rather than appearing at full strength behind a
    // sliding edge — the fade is what makes the reveal read as one motion.
    opacity: 0.6 + 0.4 * progress.value,
  }));

  return (
    <Animated.View
      style={[styles.clip, animatedStyle, style]}
      pointerEvents={expanded ? "auto" : "none"}
      accessibilityElementsHidden={!expanded}
      importantForAccessibility={expanded ? "auto" : "no-hide-descendants"}
    >
      <View onLayout={handleLayout}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: "hidden",
  },
});
