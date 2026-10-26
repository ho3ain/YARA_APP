/**
 * SwipeActionRow — the canonical one-action swipe row (B2, §41/A).
 *
 * Gesture+shared-value infrastructure, the same class as ui/Sheet — this is
 * why it lives in components/motion (the raw-reanimated allowlist). Features
 * compose it; they never import Reanimated for a swipe again.
 *
 * Contract:
 *  - ONE action per row. Swipes are shortcuts, never the only path: the row's
 *    children keep their own buttons, and this component adds nothing the
 *    children cannot already do.
 *  - RTL-first: the drag is expressed in LOGICAL direction — the user drags
 *    toward the end of reading (leftward in this app's RTL) to reveal the
 *    action panel, which sits on the mirrored edge.
 *  - Reduced motion: snaps collapse to instant (the canonical spring token
 *    already resolves to duration 0 under reduce-motion).
 *  - Scroll-safe: the pan activates only on mostly-horizontal movement, so
 *    vertical list scrolling always wins.
 */
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { I18nManager, Pressable, StyleSheet, View } from "react-native";
import { spacing } from "@/src/constants/spacing";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { AppIcon, type IconName } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useMotion } from "@/src/lib/motion/accessibility";

/** Drag (logical px) that snaps the row open; twice that fires immediately. */
const OPEN_THRESHOLD = 56;
/** Fire threshold — a decisive flick past the open point acts at once. */
const FIRE_THRESHOLD = 120;

export type SwipeAction = {
  key: string;
  label: string;
  icon: IconName;
  /** Fired once per gesture — the parent owns the mutation and its guards. */
  onPress: () => void;
  disabled?: boolean;
};

/**
 * Pure intent math (unit-tested): a logical drag distance → what the release
 * means. `drag` is already mirrored to logical space (positive = toward the
 * action panel).
 */
export function swipeIntent(
  logicalDrag: number,
): { open: boolean; fire: boolean } {
  // Called from the Pan gesture's onEnd on the UI runtime as well as from JS
  // unit tests; it must be a real worklet, not a remote JS function.
  "worklet";
  if (logicalDrag >= FIRE_THRESHOLD) return { open: false, fire: true };
  if (logicalDrag >= OPEN_THRESHOLD) return { open: true, fire: false };
  return { open: false, fire: false };
}

export function SwipeActionRow({
  action,
  children,
}: {
  action: SwipeAction;
  children: React.ReactNode;
}) {
  const theme = useAppTheme();
  const motion = useMotion();
  const isRTL = I18nManager.getConstants().isRTL === true;
  // Translation of the row in SCREEN space; positive = finger moved right.
  const translate = useSharedValue(0);
  // Resolved OUTSIDE the worklet: the reduced-motion contract already turns
  // the gentle spring into { duration: 0 } — one code path, token-driven.
  const spring = motion.spring("gentle");
  const snapConfig =
    (spring as { duration?: number }).duration === 0
      ? undefined
      : { damping: (spring as { damping?: number }).damping, stiffness: (spring as { stiffness?: number }).stiffness };
  const snapTo = (open: boolean) => {
    "worklet";
    const target = open ? -OPEN_THRESHOLD : 0;
    if (snapConfig === undefined) {
      // Reduced motion — the token collapsed to instant.
      translate.value = withTiming(target, { duration: 0 });
    } else {
      translate.value = withSpring(target, snapConfig);
    }
  };

  const pan = Gesture.Pan()
    .enabled(!action.disabled)
    // Mostly-horizontal drags only — vertical scrolling always wins.
    .activeOffsetX([-14, 14])
    .failOffsetY([-10, 10])
    .onUpdate((event) => {
      const logical = isRTL ? -event.translationX : event.translationX;
      // Rubber-band past the fire point instead of running away.
      const clamped =
        logical < 0
          ? logical / 3
          : Math.min(logical, FIRE_THRESHOLD + OPEN_THRESHOLD);
      translate.value = isRTL ? -clamped : clamped;
    })
    .onEnd(() => {
      const logical = isRTL ? -translate.value : translate.value;
      const intent = swipeIntent(logical);
      if (intent.fire) {
        runOnJS(action.onPress)();
        snapTo(false);
      } else {
        snapTo(intent.open);
      }
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translate.value }],
  }));

  return (
    <View style={styles.clip}>
      {/* The revealed panel — mirrored to the reading-end edge. */}
      <View
        style={[
          styles.actionPanel,
          isRTL ? styles.actionPanelStart : styles.actionPanelEnd,
        ]}
        renderToHardwareTextureAndroid
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.label}
          disabled={action.disabled}
          onPress={() => {
            action.onPress();
            snapTo(false);
          }}
          style={({ pressed }) => [
            styles.actionButton,
            { backgroundColor: theme.colors.action.primary },
            pressed && { opacity: theme.motion.pressed.opacity },
          ]}
          hitSlop={theme.accessibility.hitSlop}
        >
          <AppIcon
            name={action.icon}
            size={theme.icons.md}
            color={theme.colors.text.inverse}
          />
          <AppText variant="labelSm" style={{ color: theme.colors.text.inverse }}>
            {action.label}
          </AppText>
        </Pressable>
      </View>
      <GestureDetector gesture={pan}>
        <Animated.View style={rowStyle}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: "hidden",
  },
  actionPanel: {
    position: "absolute",
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  // RTL: reading ends at the LEFT edge, so the panel lives there.
  actionPanelStart: {
    left: 0,
    alignItems: "flex-start",
    width: OPEN_THRESHOLD * 2,
  },
  actionPanelEnd: {
    right: 0,
    alignItems: "flex-end",
    width: OPEN_THRESHOLD * 2,
  },
  actionButton: {
    width: OPEN_THRESHOLD,
    minHeight: 64,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
});
