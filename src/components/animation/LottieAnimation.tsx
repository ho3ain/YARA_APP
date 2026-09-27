/**
 * LottieAnimation — THE adapter between YARA and lottie-react-native (B13).
 *
 * Features never import the Lottie library directly:
 *
 *     Feature → components/animation (this adapter) → lottie-react-native
 *
 * Why the dependency exists at all (dependency-discipline record):
 *   - `lottie-react-native@^7.5` is an Expo-SDK-supported library (works in
 *     Expo Go; prebuild plugin for dev builds), peers RN >= 0.84 — our
 *     RN 0.86.3 qualifies. `@lottiefiles/dotlottie-react@^0.13.5` is its
 *     required renderer peer. No other animation dependency was added, and
 *     the Reanimated/motion system remains the only UI-thread motion system
 *     (Lottie is for DESIGNER-ASSET animation only — never for UI choreography,
 *     which stays on motion tokens, P2 §44).
 *
 * Honesty rules baked in here:
 *  - reduced motion → NO playing animation: the final frame, statically
 *    (`autoPlay=false, progress=1`) — the canonical reduced-motion contract;
 *  - a missing/invalid asset renders NOTHING (with a dev-only warning) —
 *    a broken animation must never crash a screen or fake a state;
 *  - the animation is DECORATIVE by default: the caller's text carries the
 *    meaning (P4 — never animation-only feedback).
 */
import LottieView from "lottie-react-native";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";

import { useMotion } from "@/src/lib/motion/accessibility";

type LottieAnimationProps = {
  /** The required .json animation source (an object with `layers`). */
  source: unknown;
  /** Play on mount. Default true — reduced motion overrides to a still. */
  autoPlay?: boolean;
  loop?: boolean;
  /** Decorative by default; set a label ONLY when no text twin exists. */
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  /** nominal pixel size; the JSON viewBox scales to it. */
  size?: number;
};

/** Minimal structural validation — a real YARA asset has `layers` + `op`. */
function isValidLottieSource(source: unknown): source is {
  layers: unknown[];
  op: number;
} {
  return (
    typeof source === "object" &&
    source !== null &&
    Array.isArray((source as { layers?: unknown }).layers) &&
    typeof (source as { op?: unknown }).op === "number"
  );
}

export function LottieAnimation({
  source,
  autoPlay = true,
  loop = false,
  accessibilityLabel,
  testID,
  style,
  size = 96,
}: LottieAnimationProps) {
  const theme = useAppTheme();
  const motion = useMotion();

  useEffect(() => {
    if (!isValidLottieSource(source)) {
      if (__DEV__) {
        // eslint-disable-next-line no-console
        console.warn(
          "[animation] invalid Lottie source — rendering nothing (B13 contract: never crash, never fake).",
        );
      }
    }
  }, [source]);

  if (!isValidLottieSource(source)) return null;

  return (
    // The A11Y semantics live on the wrapper View (LottieView's own types do
    // not carry them): label = announced, no label = decorative (P4 default).
    <View
      style={[{ width: size, height: size }, style]}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={accessibilityLabel ? undefined : true}
      importantForAccessibility={accessibilityLabel ? "auto" : "no-hide-descendants"}
      testID={testID}
    >
      <LottieView
        source={source as never} // structurally validated above
        autoPlay={motion.reduced ? false : autoPlay}
        // Reduced motion → the FINAL state, held still (progress 1). The
        // meaning survives: the finished checkmark is the message, motion was
        // only its arrival.
        progress={motion.reduced ? 1 : undefined}
        loop={loop}
        style={StyleSheet.absoluteFill}
        cacheComposition
        renderMode="AUTOMATIC"
        // Token binding: the asset's strokes follow the BRAND token, so a
        // hand-authored asset stays theme-safe (no hex inside feature code).
        colorFilters={[
          { keypath: "ring-stroke", color: theme.colors.action.primary },
          { keypath: "check-stroke", color: theme.colors.action.primary },
        ]}
      />
    </View>
  );
}
