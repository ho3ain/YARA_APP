import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useEffect, useState } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { Animated, Easing, View } from "react-native";

/**
 * YARA skeleton system (P1-8).
 *
 * One place owns placeholder geometry and motion:
 *   - `Skeleton`            base block (rect by default, circle via `round`)
 *   - `SkeletonText`        1..n text lines with the classic 100/60/40 tail
 *   - `SkeletonAvatar`      circle sized like an avatar row
 *   - `SkeletonCard`        card composite: avatar + two lines + a block
 *
 * Motion: a subtle opacity pulse via the RN core Animated driver — no new
 * dependency, no Reanimated (P0/P1 rule). The pulse reads `theme.motion`:
 * under the reduced-motion preset its durations are 0, so the skeletons
 * render STATIC at the mid opacity — loading never depends on animation
 * (P1 §19). Skeletons paint `background.disabled` — the semantic
 * placeholder step in BOTH themes (#E7EAF0 light / #1B2431 dark), visible on
 * cards and page background without shouting.
 */

const PULSE_MIN = 0.55;
const PULSE_MAX = 1;

function usePulse(enabled: boolean): Animated.Value {
  const [value] = useState(() => new Animated.Value(PULSE_MIN));

  useEffect(() => {
    if (!enabled) {
      value.stopAnimation();
      value.setValue(PULSE_MIN);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, {
          toValue: PULSE_MAX,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(value, {
          toValue: PULSE_MIN,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [enabled, value]);

  return value;
}

export type SkeletonProps = {
  width?: number | `${number}%`;
  height?: number;
  /** Perfect circle (radius = size/2) — avatar/dot geometry. */
  round?: boolean;
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

export function Skeleton({
  width = "100%",
  height = 14,
  round = false,
  radius,
  style,
}: SkeletonProps) {
  const theme = useAppTheme();
  // motion tokens are `as const` (type literal 250) but applyDisplayPresets
  // zeroes them at runtime when the reduce-motion setting is on.
  const reduceMotion = (theme.motion.normal as number) === 0;
  const pulse = usePulse(!reduceMotion);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius: round ? Math.ceil(height / 2) : (radius ?? theme.radius.sm),
          backgroundColor: theme.colors.background.disabled,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
}

export function SkeletonText({
  lines = 3,
  lineHeight,
  gap,
  lastLineWidth = "60%",
  style,
}: {
  lines?: number;
  lineHeight?: number;
  gap?: number;
  lastLineWidth?: number | `${number}%`;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useAppTheme();
  const row = lineHeight ?? theme.typography.body.md.lineHeight;
  const spacing = gap ?? theme.spacing.sm;

  return (
    <View
      style={[{ gap: spacing }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          height={row}
          width={index === lines - 1 ? lastLineWidth : "100%"}
        />
      ))}
    </View>
  );
}

export function SkeletonAvatar({
  size = 44,
  style,
}: {
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return <Skeleton width={size} height={size} round style={style} />;
}

export function SkeletonCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const theme = useAppTheme();

  return (
    <View
      style={[
        {
          borderRadius: theme.radius.xl,
          borderWidth: theme.borders.thin,
          borderColor: theme.colors.border.secondary,
          backgroundColor: theme.colors.background.surface,
          padding: theme.spacing[16],
          gap: theme.spacing[16],
        },
        style,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={{ flexDirection: "row-reverse", alignItems: "center", gap: theme.spacing.md }}>
        <SkeletonAvatar size={44} />
        <View style={{ flex: 1, gap: theme.spacing.xs }}>
          <Skeleton width="55%" height={theme.typography.label.lg.lineHeight} />
          <Skeleton width="35%" height={theme.typography.caption.md.lineHeight} />
        </View>
      </View>
      <SkeletonText lines={2} />
      <Skeleton width="100%" height={92} radius={theme.radius.md} />
    </View>
  );
}
