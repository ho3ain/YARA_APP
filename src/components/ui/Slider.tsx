/**
 * Slider — the canonical single-value slider (§08/A).
 *
 * Built on react-native-gesture-handler (already the app's gesture system via
 * Sheet) — no new dependency. Honesty rules:
 *  - the value lives in `accessibilityValue` and moves with the
 *    adjustIncrease/adjustDecrease screen-reader actions, so touch is never
 *    the only channel (a finger-drag-only control would lock screen readers
 *    out of the very data they need);
 *  - steps are exact: every produced value is `min + n*step`, clamped;
 *  - RTL mirrors the geometry (min on the right) because the app's reading
 *    direction is RTL — verified in tests via I18nManager constants.
 */
// E5 in docs/ui-audit/PHASE-2-EXCEPTIONS.md: a drag control IS gesture +
// shared-value infrastructure; same class as ui/Sheet.
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useAppTheme } from "@/src/theme/useAppTheme";
import React, { useCallback, useState } from "react";
import { I18nManager, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  // ui-audit:allow(raw-reanimated) — see E5, docs/ui-audit/PHASE-2-EXCEPTIONS.md.
} from "react-native-reanimated";

type SliderProps = {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  /** Required: a bare draggable number means nothing to a screen reader. */
  accessibilityLabel: string;
};

/**
 * Slider math shared by JS handlers and UI-runtime worklets. These helpers
 * are real worklets: the Pan callback and animated thumb style run on the UI
 * runtime, where calling an ordinary useCallback helper is a synchronous
 * remote JS call and crashes under Reanimated 4 / Worklets.
 */
function sliderFraction(value: number, min: number, max: number): number {
  "worklet";
  return max === min ? 0 : (value - min) / (max - min);
}

function steppedSliderValue(
  fraction: number,
  min: number,
  max: number,
  step: number,
): number {
  "worklet";
  const clamped = Math.min(1, Math.max(0, fraction));
  const raw = min + clamped * (max - min);
  const stepped = Math.round(raw / step) * step;
  return Math.min(max, Math.max(min, Number(stepped.toFixed(6))));
}

export function Slider({
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  accessibilityLabel,
}: SliderProps) {
  const theme = useAppTheme();
  const [width, setWidth] = useState(0);
  const isRTL = I18nManager.getConstants().isRTL === true;
  // Live thumb fraction while dragging (0..1 in LTR space); settled state
  // stays derived from `value` so the prop remains the single truth.
  const dragFraction = useSharedValue<number | null>(null);

  const clampToStep = useCallback(
    (fraction: number) => steppedSliderValue(fraction, min, max, step),
    [min, max, step],
  );

  const fractionOf = useCallback(
    (v: number) => sliderFraction(v, min, max),
    [min, max],
  );

  const gesture = Gesture.Pan()
    .enabled(!disabled && width > 0)
    .onUpdate((event) => {
      const x = event.x;
      dragFraction.value = isRTL ? 1 - x / width : x / width;
      // Compute with the UI-safe worklet helper first; only the resulting
      // primitive crosses back to JS through runOnJS.
      const nextValue = steppedSliderValue(dragFraction.value, min, max, step);
      runOnJS(onValueChange)(nextValue);
    })
    .onEnd(() => {
      dragFraction.value = null;
    });

  const settleFromPress = (locationX: number) => {
    if (disabled || width === 0) return;
    const fraction = isRTL ? 1 - locationX / width : locationX / width;
    onValueChange(clampToStep(fraction));
  };

  const shownFraction = dragFraction.value ?? fractionOf(value);

  const thumbStyle = useAnimatedStyle(() => {
    const fraction =
      dragFraction.value ?? sliderFraction(value, min, max);
    return { left: `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%` };
  });

  const adjustableActions = (direction: "increment" | "decrement") => {
    const next = clampToStep(fractionOf(value) + (direction === "increment" ? 1 : -1) * (step / (max - min || 1)));
    onValueChange(next);
  };

  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[
        { name: "increment" },
        { name: "decrement" },
      ]}
      onAccessibilityAction={(event) => {
        if (disabled) return;
        if (event.nativeEvent.actionName === "increment") adjustableActions("increment");
        if (event.nativeEvent.actionName === "decrement") adjustableActions("decrement");
      }}
      accessibilityState={{ disabled: disabled || undefined }}
    >
      <GestureDetector gesture={gesture}>
        <Pressable
          onPress={(event) => settleFromPress(event.nativeEvent.locationX)}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          disabled={disabled}
          style={({ pressed }) => [
            styles.trackRow,
            pressed && !disabled && { opacity: theme.motion.pressed.opacity },
          ]}
          hitSlop={theme.accessibility.hitSlop}
        >
          <View
            style={[
              styles.track,
              { backgroundColor: theme.colors.border.secondary },
            ]}
          >
            <View
              style={[
                styles.fill,
                {
                  backgroundColor: disabled
                    ? theme.colors.action.disabled
                    : theme.colors.action.primary,
                  [isRTL ? "right" : "left"]: 0,
                  width: `${Math.round(Math.min(1, Math.max(0, shownFraction)) * 100)}%`,
                },
              ]}
            />
          </View>
          <Animated.View
            style={[
              styles.thumb,
              {
                backgroundColor: theme.colors.background.surface,
                borderColor: disabled
                  ? theme.colors.action.disabled
                  : theme.colors.action.primary,
                // Center the 22dp thumb on the fraction point.
                marginStart: isRTL ? undefined : -11,
                marginEnd: isRTL ? -11 : undefined,
              },
              thumbStyle,
            ]}
          />
        </Pressable>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  trackRow: {
    // Generous vertical grip around a slim track; the thumb rides absolute.
    paddingVertical: 14,
    justifyContent: "center",
  },
  track: {
    height: 4,
    borderRadius: 999,
    overflow: "hidden",
  },
  fill: {
    position: "absolute",
    top: 0,
    bottom: 0,
  },
  thumb: {
    position: "absolute",
    top: "50%",
    marginTop: -11,
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 2.5,
  },
});
