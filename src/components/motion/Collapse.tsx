/**
 * Collapse — the canonical expand/collapse surface (accordion body).
 *
 * Lives in components/motion for the same reason SwipeActionRow does: it owns
 * a shared value, so it is infrastructure, and features compose it instead of
 * importing Reanimated themselves (ui-audit `raw-reanimated`).
 *
 * Contract:
 *  - The height is measured, never guessed: the clip animates from 0 to the
 *    child's real height, so long Persian labels and Dynamic Type cannot clip.
 *  - The child is laid out OUT OF FLOW (absolute) while it is measured. That is
 *    what makes the measurement independent of the clip: a child inside a
 *    0-height box would otherwise be measured at the box's height, the value
 *    would stay 0, and the section could never open.
 *  - FAIL-OPEN, twice over: before the first measurement an open section is
 *    rendered at its natural height (plain style, no animated `undefined`), so
 *    a missing or late measurement can never leave a section looking empty. The
 *    animated style only ever carries real numbers.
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
  // A primitive dependency: `useMotion()` returns a fresh object every render,
  // so effects must depend on the resolved number, not on the object.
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

  const measured = contentHeight > 0;

  const animatedStyle = useAnimatedStyle(() => ({
    height: contentHeight * progress.value,
    // The body settles in rather than appearing at full strength behind a
    // moving edge — the fade is what makes the reveal read as one motion.
    opacity: 0.6 + 0.4 * progress.value,
  }));

  return (
    <Animated.View
      style={[
        styles.clip,
        // Until the natural height is known the body is simply shown (open) or
        // hidden (closed) — the animated height starts once there is a number.
        measured ? animatedStyle : expanded ? styles.open : styles.closed,
        style,
      ]}
      pointerEvents={expanded ? "auto" : "none"}
      accessibilityElementsHidden={!expanded}
      importantForAccessibility={expanded ? "auto" : "no-hide-descendants"}
      testID="collapse-body"
    >
      {/*
        In flow until the natural height is known (so an open section has a real
        height to measure and to show), out of flow afterwards (so the animated
        clip can never constrain the next measurement).
      */}
      <View
        style={measured ? styles.measure : undefined}
        onLayout={handleLayout}
        testID="collapse-measure"
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: "hidden",
  },
  // Fail-open: an open section before its first measurement.
  open: {
    height: "auto",
  },
  closed: {
    height: 0,
  },
  measure: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
});
