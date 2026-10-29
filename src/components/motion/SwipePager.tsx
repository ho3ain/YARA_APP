/**
 * SwipePager — a horizontal, gesture-only page switcher for a strip of content.
 *
 * Built for the Today week strip, where the two arrow buttons were removed in
 * favour of a direct swipe. Infrastructure (owns a shared value) → it lives in
 * components/motion, exactly like SwipeActionRow; features compose it.
 *
 * Contract:
 *  - Three pages are rendered side by side — previous, current, next — so the
 *    week that is arriving is visible WHILE the finger moves. The user sees the
 *    old page leave and the new one take its place; nothing teleports.
 *  - Direct manipulation: resisted travel, clamped at one page, so the gesture
 *    is visible before it commits and can always be abandoned.
 *  - Commit: the host swaps the page data at release and the strip then springs
 *    back to rest. Because the neighbouring page is already the new current one,
 *    "springing back" reads as the incoming page sliding into place — no flash,
 *    no jump, no completion callback.
 *  - It never *replaces* an accessible path: the host passes the same
 *    `accessibilityActions` the strip needs, so screen-reader users keep
 *    previous/next without arrows.
 *  - Vertical scrolling always wins (`failOffsetY`), and only a decisive
 *    distance or velocity commits — an accidental drag simply settles back.
 *  - Reduced motion resolves every settle to duration 0 (token-driven).
 */
import React, { useCallback, useState } from "react";
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { useMotion } from "@/src/lib/motion/accessibility";

/** Fraction of the page width the finger must travel (or flick past) to commit. */
const COMMIT_FRACTION = 0.24;
/** Velocity (px/s) that commits even before the distance is reached. */
const COMMIT_VELOCITY = 520;
/** Resistance applied to the drag, so the strip never runs away. */
const DRAG_DAMPING = 0.55;

type Props = {
  /** The page before the current one (rendered to the LEFT). */
  previous: React.ReactNode;
  current: React.ReactNode;
  /** The page after the current one (rendered to the RIGHT). */
  next: React.ReactNode;
  /** Finger moved LEFT — the next page takes over. */
  onNext: () => void;
  /** Finger moved RIGHT. */
  onPrev: () => void;
  accessibilityActions?: { name: string; label?: string }[];
  onAccessibilityAction?: (event: { nativeEvent: { actionName: string } }) => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function SwipePager({
  previous,
  current,
  next,
  onNext,
  onPrev,
  accessibilityActions,
  onAccessibilityAction,
  accessibilityLabel,
  style,
  testID,
}: Props) {
  const motion = useMotion();
  // Resolved outside the worklet: the reduced-motion contract already turned
  // the gentle spring into an instant timing.
  const spring = motion.spring("gentle");
  const springDuration = (spring as { duration?: number }).duration;
  const damping = (spring as { damping?: number }).damping;
  const stiffness = (spring as { stiffness?: number }).stiffness;

  const [width, setWidth] = useState(0);
  /**
   * Drag offset from rest, in px. The rest position is derived in the animated
   * style (`drag - width`, i.e. the middle page centred), so a width change
   * needs no effect and no write to a shared value.
   */
  const drag = useSharedValue(0);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    setWidth((prev) => (prev === nextWidth ? prev : nextWidth));
  }, []);

  // JS side of a commit: swap the data. Deliberately does not touch `drag` —
  // the gesture worklet owns every write to it.
  const commit = useCallback(
    (direction: -1 | 1) => {
      if (direction === 1) onNext();
      else onPrev();
    },
    [onNext, onPrev],
  );

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onUpdate((event) => {
      if (width === 0) return;
      // Never past a full neighbour page: the strip is a window, not a rail.
      drag.value = Math.max(-width, Math.min(width, event.translationX * DRAG_DAMPING));
    })
    .onEnd((event) => {
      if (width === 0) return;
      const commitDistance = width * COMMIT_FRACTION;
      if (
        event.translationX <= -commitDistance ||
        event.velocityX <= -COMMIT_VELOCITY
      ) {
        runOnJS(commit)(1);
      } else if (
        event.translationX >= commitDistance ||
        event.velocityX >= COMMIT_VELOCITY
      ) {
        runOnJS(commit)(-1);
      }
      // Return to rest: with the data already swapped the incoming page slides
      // into the centre, which is the motion the user asked to see.
      if (springDuration === 0) {
        drag.value = withTiming(0, { duration: 0 });
      } else {
        drag.value = withSpring(0, { damping, stiffness });
      }
    });

  const animatedStyle = useAnimatedStyle(() => ({
    // Rest = the middle page centred; the drag moves the whole track.
    transform: [{ translateX: drag.value - width }],
  }));

  // Before the first layout there is no page width to page by: show the current
  // page alone at full width instead of an unmeasured strip.
  if (width === 0) {
    return (
      <View
        style={[styles.clip, style]}
        onLayout={handleLayout}
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={onAccessibilityAction}
      >
        {current}
      </View>
    );
  }

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[styles.clip, style]}
        onLayout={handleLayout}
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={onAccessibilityAction}
      >
        <Animated.View
          style={[
            styles.track,
            { width: width * 3, flexDirection: "row", direction: "ltr" },
            animatedStyle,
          ]}
        >
          <View style={{ width }}>{previous}</View>
          <View style={{ width }}>{current}</View>
          <View style={{ width }}>{next}</View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: "hidden",
  },
  track: {
    alignItems: "stretch",
  },
});
