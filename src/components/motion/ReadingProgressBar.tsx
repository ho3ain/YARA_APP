/**
 * §44/A — the visible reading-progress line.
 *
 * A thin track under the article header whose fill mirrors the reader's own
 * scroll position (0..1) through a Reanimated shared value — no JS re-renders
 * per scroll event. It is a mirror of real scroll state, not an animation and
 * not a claim: there is no stored "read %", and nothing persists (a cross-
 * session "continue reading" needs a reader-history endpoint, which does not
 * exist yet).
 *
 * Left out of the accessibility tree on purpose: screen readers already have
 * the scroll position; announcing every percentage step would be noise.
 */
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";

import { useAppTheme } from "@/src/theme/useAppTheme";
import React from "react";
import { StyleSheet, View } from "react-native";

export function ReadingProgressBar({ progress }: { progress: SharedValue<number> }) {
  const theme = useAppTheme();

  const fillStyle = useAnimatedStyle(() => ({
    flexGrow: Math.max(0, Math.min(1, progress.value)),
    // flexBasis 0 + flexGrow = the fractional width; flexShrink 1 lets a
    // clamped value never overflow the track.
    flexShrink: 1,
    flexBasis: 0,
  }));

  return (
    <View
      testID="reading-progress-track"
      style={[styles.track, { backgroundColor: theme.colors.border.secondary }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          fillStyle,
          { backgroundColor: theme.colors.action.primary },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 3,
    width: "100%",
    overflow: "hidden",
  },
});
