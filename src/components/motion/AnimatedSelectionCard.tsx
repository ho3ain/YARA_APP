import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { AppText } from "@/src/components/ui/AppText";
import { useMotion } from "@/src/lib/motion/accessibility";
import { easingFor } from "@/src/lib/motion/easing";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { AnimatedPressable } from "./AnimatedPressable";

/** Radio card: selection transition and press feedback respect reduced motion. */
export function AnimatedSelectionCard({ title, selected, onPress, leading, compact = false, role = "radio" }: { title: string; selected: boolean; onPress: () => void; leading?: React.ReactNode; compact?: boolean; role?: "radio" | "button" }) {
  const theme = useAppTheme();
  const motion = useMotion();
  const styles = createStyles(theme);
  const progress = useSharedValue(selected ? 1 : 0);
  const duration = motion.duration("normal");
  useEffect(() => {
    progress.value = withTiming(selected ? 1 : 0, { duration, easing: easingFor("standard") });
  }, [selected, duration, progress]);
  const surface = theme.colors.background.surface;
  const selectedSurface = theme.colors.action.primarySoft;
  const border = theme.colors.border.primary;
  const accent = theme.colors.action.primary;
  const cardStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [surface, selectedSurface]),
    borderColor: interpolateColor(progress.value, [0, 1], [border, accent]),
  }));
  const radioStyle = useAnimatedStyle(() => ({ borderColor: interpolateColor(progress.value, [0, 1], [border, accent]) }));
  const dotStyle = useAnimatedStyle(() => ({ opacity: progress.value, transform: [{ scale: progress.value }] }));
  return (
    <AnimatedPressable onPress={onPress} scaleOnPress accessibilityRole={role} accessibilityLabel={title} accessibilityState={role === "radio" ? { checked: selected } : undefined}>
      <Animated.View style={[styles.card, compact && styles.compact, cardStyle]}>
        {leading ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{leading}</View> : null}
        <AppText variant="bodyMd" weight="medium" style={styles.title}>{title}</AppText>
        <Animated.View style={[styles.radio, radioStyle]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Animated.View style={[styles.dot, dotStyle]} />
        </Animated.View>
      </Animated.View>
    </AnimatedPressable>
  );
}
function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: { flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md, minHeight: theme.spacing[64],
      paddingHorizontal: theme.spacing.lg, paddingVertical: theme.spacing.md, borderRadius: theme.radius.lg, borderWidth: theme.borders.thin },
    compact: { minHeight: theme.spacing[48], paddingVertical: theme.spacing.sm },
    title: { flex: 1, textAlign: "right", color: theme.colors.text.primary },
    radio: { width: theme.spacing[24], height: theme.spacing[24], borderRadius: theme.radius.pill, borderWidth: theme.borders.medium, alignItems: "center", justifyContent: "center" },
    dot: { width: theme.spacing[12], height: theme.spacing[12], borderRadius: theme.radius.pill, backgroundColor: theme.colors.action.primary },
  });
}
