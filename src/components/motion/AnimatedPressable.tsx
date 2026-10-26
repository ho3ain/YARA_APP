/**
 * AnimatedPressable (P2-14 §24) — the canonical press-interaction primitive.
 *
 * Provides exactly three abilities, nothing more:
 *   1. pressed opacity via `theme.motion.pressed.opacity` (the P1 contract —
 *      THE canonical touch feedback; preserved under reduced motion because
 *      it communicates state, not decoration).
 *   2. OPTIONAL subtle scale (`scaleOnPress`) for the few surfaces where a
 *      physical cue genuinely helps (P2 §24: do not scale everything).
 *      Suppressed automatically under reduced motion.
 *   3. OPTIONAL semantic haptic boundary (`haptic`) — fired once on
 *      press-in, never per frame (P2 §42). Default: none — most buttons
 *      must stay silent (P2 §38: do not make every tap vibrate).
 *
 * Accessibility: props pass through untouched (role/label/state are the
 * caller's contract, same as Pressable).
 *
 * Worklet discipline (P2 §7): only shared-value math runs on the UI thread;
 * the haptic is a single JS handoff per press-in.
 *
 * Children: a render-function child still receives Pressable's press state
 * directly (the animated wrapper is skipped for that case); a static child
 * is wrapped in a non-layout-affecting animated View that carries the
 * press feedback.
 */

import React from "react";
import { Pressable } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { haptics, type HapticEvent } from "@/src/lib/haptics";
import { useMotion } from "@/src/lib/motion/accessibility";

type AnimatedPressableProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "style"
> & {
  children?: React.ReactNode;
  style?: React.ComponentProps<typeof Pressable>["style"];
  /** Subtle scale cue (theme.motion.pressed.scale). Default: false. */
  scaleOnPress?: boolean;
  /** Semantic haptic fired once per press-in. Default: none. */
  haptic?: HapticEvent;
};

export const AnimatedPressable = React.forwardRef<
  React.ElementRef<typeof Pressable>,
  AnimatedPressableProps
>(function AnimatedPressable(
  { scaleOnPress = false, haptic: hapticEvent, style, onPressIn, children, ...props },
  ref,
) {
  const motion = useMotion();
  const pressed = useSharedValue(0);

  // useAnimatedStyle runs on the UI runtime: capture resolved primitives, not
  // the useMotion() object. Calling motion.duration() in the style worklet is
  // a synchronous remote JS call under Reanimated 4 / Worklets.
  const fastDuration = motion.duration("fast");
  const reducedMotion = motion.reduced;
  const pressedOpacity = motion.pressed.opacity;
  const pressedScale = motion.pressed.scale;

  const animatedStyle = useAnimatedStyle(() => {
    const target = pressed.value === 1;
    const scale = target && scaleOnPress && !reducedMotion ? pressedScale : 1;
    return {
      opacity: withTiming(target ? pressedOpacity : 1, {
        duration: fastDuration,
      }),
      transform: [{ scale: withTiming(scale, { duration: fastDuration }) }],
    };
  });

  return (
    <Pressable
      ref={ref}
      onPressIn={(e) => {
        pressed.value = 1;
        if (hapticEvent) haptics[hapticEvent]();
        onPressIn?.(e);
      }}
      onPressOut={() => {
        pressed.value = 0;
      }}
      style={style}
      {...props}
    >
      {typeof children === "function" ? (
        children
      ) : (
        <Animated.View style={animatedStyle}>{children}</Animated.View>
      )}
    </Pressable>
  );
});
