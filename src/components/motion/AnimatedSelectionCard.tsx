import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { AppText } from "@/src/components/ui/AppText";
import { Chip } from "@/src/components/ui/Chip";
import { useMotion } from "@/src/lib/motion/accessibility";
import { easingFor } from "@/src/lib/motion/easing";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { AnimatedPressable } from "./AnimatedPressable";

/** Radio card: selection transition and press feedback respect reduced motion. */
export function AnimatedSelectionCard({
  title,
  subtitle,
  badge,
  trailingBadge,
  selected,
  onPress,
  leading,
  compact = false,
  role = "radio",
  customBackgroundColor,
  selectedSurfaceColor,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  trailingBadge?: React.ReactNode;
  selected: boolean;
  onPress: () => void;
  leading?: React.ReactNode;
  compact?: boolean;
  role?: "radio" | "button";
  customBackgroundColor?: string;
  selectedSurfaceColor?: string;
}) {
  const theme = useAppTheme();
  const motion = useMotion();
  const styles = createStyles(theme);
  const progress = useSharedValue(selected ? 1 : 0);
  const duration = motion.duration("normal");

  useEffect(() => {
    progress.value = withTiming(selected ? 1 : 0, {
      duration,
      easing: easingFor("standard"),
    });
  }, [selected, duration, progress]);

  const surface = customBackgroundColor ?? theme.colors.background.surface;
  const selectedSurface = selectedSurfaceColor ?? customBackgroundColor ?? theme.colors.action.primarySoft;
  const border = theme.colors.border.secondary;
  const accent = theme.colors.action.primary;

  const cardStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      [surface, selectedSurface],
    ),
    borderColor: interpolateColor(progress.value, [0, 1], [border, accent]),
  }));

  const radioStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(progress.value, [0, 1], [border, accent]),
  }));

  const dotStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: progress.value }],
  }));

  return (
    <AnimatedPressable
      onPress={onPress}
      scaleOnPress
      accessibilityRole={role}
      accessibilityLabel={`${title}${subtitle ? ` - ${subtitle}` : ""}`}
      accessibilityState={role === "radio" ? { checked: selected } : undefined}
    >
      <Animated.View
        style={[styles.card, compact && styles.compact, cardStyle]}
      >
        {leading ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {leading}
          </View>
        ) : null}

        <View style={styles.textColumn}>
          <View style={styles.titleRow}>
            <AppText
              variant="bodyMd"
              weight="bold"
              numberOfLines={1}
              style={styles.title}
            >
              {title}
            </AppText>
            {badge ? (
              <Chip label={badge} size="sm" variant={selected ? "primary" : "neutral"} />
            ) : null}
          </View>
          {subtitle ? (
            <AppText
              variant="captionMd"
              color={selected ? "primary" : "secondary"}
              numberOfLines={2}
              style={styles.subtitle}
            >
              {subtitle}
            </AppText>
          ) : null}
        </View>

        <View style={styles.trailingGroup}>
          {trailingBadge ? trailingBadge : null}
          <Animated.View
            style={[styles.radio, radioStyle]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Animated.View style={[styles.dot, dotStyle]} />
          </Animated.View>
        </View>
      </Animated.View>
    </AnimatedPressable>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    card: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.md,
      minHeight: theme.spacing[64],
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1.5,
    },
    compact: {
      minHeight: theme.spacing[48],
      paddingVertical: theme.spacing.sm,
    },
    textColumn: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    titleRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: theme.spacing.xs,
      flexWrap: "nowrap",
    },
    title: {
      textAlign: "right",
      color: theme.colors.text.primary,
      flexShrink: 1,
    },
    subtitle: {
      textAlign: "right",
    },
    trailingGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    radio: {
      width: theme.spacing[24],
      height: theme.spacing[24],
      borderRadius: theme.radius.pill,
      borderWidth: theme.borders.medium,
      alignItems: "center",
      justifyContent: "center",
    },
    dot: {
      width: theme.spacing[12],
      height: theme.spacing[12],
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.action.primary,
    },
  });
}
