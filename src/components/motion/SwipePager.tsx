/**
 * SwipePager — horizontal, gesture-only paging for a strip of content.
 *
 * Built for the Today week strip, where the two arrow buttons were removed in
 * favour of a direct swipe. Infrastructure (owns a shared value) → it lives in
 * components/motion, exactly like SwipeActionRow; features compose it.
 *
 * Contract:
 *  - Direct manipulation: the content follows the finger with resistance, so
 *    the gesture is visible before it commits and can always be abandoned.
 *  - It never *replaces* an accessible path: the host passes the same
 *    `accessibilityActions` the strip needs, so screen-reader users keep
 *    previous/next without the arrows.
 *  - Vertical scrolling always wins (`failOffsetY`), and only a decisive
 *    distance or velocity commits — an accidental drag simply settles back.
 *  - Reduced motion resolves the settle to duration 0 (token-driven).
 */
import React from "react";
import { View, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { useMotion } from "@/src/lib/motion/accessibility";
import { spacing } from "@/src/constants/spacing";

/** Drag (px) past which a release pages; half of it is pure follow. */
const COMMIT_DISTANCE = 48;
/** Fast flick (px/s) that commits even before the distance is reached. */
const COMMIT_VELOCITY = 500;
/** The content may never travel further than this during a drag. */
const MAX_TRAVEL = spacing["5xl"];

type Props = {
  /** Finger moved LEFT (content continues that way in this RTL app). */
  onNext: () => void;
  /** Finger moved RIGHT. */
  onPrev: () => void;
  children: React.ReactNode;
  accessibilityActions?: { name: string; label?: string }[];
  onAccessibilityAction?: (event: { nativeEvent: { actionName: string } }) => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function SwipePager({
  onNext,
  onPrev,
  children,
  accessibilityActions,
  onAccessibilityAction,
  accessibilityLabel,
  style,
  testID,
}: Props) {
  const motion = useMotion();
  const translate = useSharedValue(0);

  // Resolved outside the worklet: the reduced-motion contract already turned
  // the gentle spring into an instant timing.
  const spring = motion.spring("gentle");
  const settle = () => {
    "worklet";
    if ((spring as { duration?: number }).duration === 0) {
      translate.value = withTiming(0, { duration: 0 });
      return;
    }
    translate.value = withSpring(0, {
      damping: (spring as { damping?: number }).damping,
      stiffness: (spring as { stiffness?: number }).stiffness,
    });
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onUpdate((event) => {
      // Resistance: half travel, capped. Never runs away with the finger.
      const damped = event.translationX * 0.5;
      translate.value = Math.max(-MAX_TRAVEL, Math.min(MAX_TRAVEL, damped));
    })
    .onEnd((event) => {
      const wantsNext =
        event.translationX <= -COMMIT_DISTANCE ||
        event.velocityX <= -COMMIT_VELOCITY;
      const wantsPrev =
        event.translationX >= COMMIT_DISTANCE ||
        event.velocityX >= COMMIT_VELOCITY;

      if (wantsNext) runOnJS(onNext)();
      else if (wantsPrev) runOnJS(onPrev)();
      settle();
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translate.value }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        testID={testID}
        style={[styles.clip, animatedStyle, style]}
        accessibilityLabel={accessibilityLabel}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={onAccessibilityAction}
      >
        <View style={styles.inner}>{children}</View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: "hidden",
  },
  inner: {
    width: "100%",
  },
});
