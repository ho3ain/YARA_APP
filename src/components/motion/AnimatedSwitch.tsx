import React, { useEffect } from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { haptics } from "@/src/lib/haptics";
import { useMotion } from "@/src/lib/motion/accessibility";
import { easingFor } from "@/src/lib/motion/easing";
import { useAppTheme } from "@/src/theme/useAppTheme";

type AnimatedSwitchProps = {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
  accessibilityHint?: string;
};

/** Token-based switch with accessible state and reduced-motion support. */
export function AnimatedSwitch({
  label,
  value,
  onValueChange,
  disabled = false,
  testID,
  accessibilityHint,
}: AnimatedSwitchProps) {
  const theme = useAppTheme();
  const motion = useMotion();
  const progress = useSharedValue(value ? 1 : 0);
  const duration = motion.duration("normal");
  useEffect(() => {
    progress.value = withTiming(value ? 1 : 0, { duration, easing: easingFor("standard") });
  }, [value, duration, progress]);
  const off = theme.colors.border.strong;
  const on = theme.colors.action.primary;
  const distance = theme.spacing[24];
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(progress.value, [0, 1], [off, on]) }));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: progress.value * distance }] }));
  const styles = StyleSheet.create({
    touch: { minWidth: theme.accessibility.touchTarget, minHeight: theme.accessibility.touchTarget, justifyContent: "center", alignItems: "center" },
    track: { width: theme.spacing[48], height: theme.spacing[24], borderRadius: theme.radius.pill, justifyContent: "center", direction: "ltr", paddingHorizontal: theme.spacing[2] },
    thumb: { width: theme.spacing[20], height: theme.spacing[20], borderRadius: theme.radius.pill, backgroundColor: theme.colors.raw.white },
  });
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => {
        if (disabled) return;
        haptics.toggle();
        onValueChange(!value);
      }}
      style={[styles.touch, disabled && { opacity: theme.motion.pressed.opacity }]}
    >
      <Animated.View style={[styles.track, track]}>
        <Animated.View style={[styles.thumb, thumb]} />
      </Animated.View>
    </Pressable>
  );
}
