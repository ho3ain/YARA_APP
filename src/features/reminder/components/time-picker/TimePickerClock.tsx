import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  PanResponder,
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { fontWeights } from "@/src/constants/typography";
import type {
  ClockPoint,
  TimePickerStep,
  TimeValue,
} from "@/src/features/treatment/types/timePicker";
import {
  angleToHour,
  getHourClockPoints,
  getMinuteClockPoints,
  minuteAngleToValue,
  polarFromTouch,
  polarOffset,
} from "@/src/features/treatment/utils/timePicker";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";

type Props = {
  value: TimeValue;
  step: TimePickerStep;
  onSelectHour: (hour: number) => void;
  onSelectMinute: (minute: number) => void;
  disabled?: boolean;
  testID?: string;
};

const CLOCK_SIZE = 264;
const LABEL_SIZE = 34;
const OUTER_RADIUS = 104;
const INNER_RADIUS = 70;
const CENTER = CLOCK_SIZE / 2;
/** Below this radius ratio a touch belongs to the inner (12–23) ring. */
const INNER_RING_RATIO = 0.62;

type FaceMetrics = { centerX: number; centerY: number; radius: number };

/**
 * The 24-hour dial (outer ring 0–11, inner ring 12–23).
 *
 * Three defects of the previous implementation are fixed here, each covered by
 * `timePicker.test.tsx`:
 *  1. the touch is resolved in the *face's* own coordinate space. Previously the
 *     angle was computed from `locationX/locationY` while the numbers were
 *     separate `Pressable`s, so a touch that landed on a label produced an angle
 *     around that 38px label instead of around the dial; window-space
 *     `pageX/pageY` (measured via `measureInWindow`) is kept as the fallback for
 *     the platform cases where `locationX` is not reported while dragging;
 *  2. the `PanResponder` is created once and reads the current callbacks through
 *     a ref, so a drag can never fire a stale `onSelectHour` from an older
 *     render;
 *  3. the hand is placed with `rotate` then `translateX` around the face center
 *     instead of `transformOrigin`, which React Native does not support (the
 *     hand used to render at a fixed angle whatever was selected);
 *  plus: minutes snap to the nearest single minute, so :37 is reachable by
 *  dragging instead of only by the keyboard.
 */
export function TimePickerClock({
  value,
  step,
  onSelectHour,
  onSelectMinute,
  disabled,
  testID,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const faceRef = useRef<View>(null);
  const metrics = useRef<FaceMetrics>({ centerX: CENTER, centerY: CENTER, radius: CLOCK_SIZE / 2 });
  const [, forceMeasure] = useState(0);

  const measure = useCallback(() => {
    const face = faceRef.current;
    // Guarded: `measureInWindow` is absent on a host ref in some test runners
    // and before the first native mount; the default (face-centered) metrics are
    // then used, which is also what a same-size face would measure to.
    if (!face || typeof face.measureInWindow !== "function") return;
    face.measureInWindow((x, y, width) => {
      if (!width) return;
      metrics.current = { centerX: x + width / 2, centerY: y + width / 2, radius: width / 2 };
    });
  }, []);

  useLayoutEffect(measure, [measure]);

  useEffect(() => {
    // The dialog slides/fades in, so the first measurement can be taken while
    // the face is still at its pre-animation position.
    const timer = setTimeout(measure, 120);
    return () => clearTimeout(timer);
  }, [measure, step]);

  const points: ClockPoint[] = useMemo(
    () => (step === "hour" ? getHourClockPoints() : getMinuteClockPoints()),
    [step],
  );

  const selectedValue = step === "hour" ? value.hour : value.minute;

  // Keep the latest callbacks reachable from a responder created exactly once.
  const handlers = useRef({ step, onSelectHour, onSelectMinute, disabled });
  handlers.current = { step, onSelectHour, onSelectMinute, disabled };

  const selectAt = useCallback((event: GestureResponderEvent) => {
    const current = handlers.current;
    if (current.disabled) return;

    const { locationX, locationY, pageX, pageY } = event.nativeEvent;
    // `locationX/Y` are relative to the responder — which is the face itself, so
    // its own center is the exact origin and no measurement can be stale. Android
    // sometimes reports them as `undefined` during a move, in which case the
    // window-space pair is used against the rect measured on layout.
    const local = Number.isFinite(locationX) && Number.isFinite(locationY);
    const { angle, radiusRatio } = polarFromTouch(
      local
        ? { x: locationX as number, y: locationY as number, centerX: CENTER, centerY: CENTER, radius: CENTER }
        : {
            x: pageX ?? 0,
            y: pageY ?? 0,
            centerX: metrics.current.centerX,
            centerY: metrics.current.centerY,
            radius: metrics.current.radius,
          },
    );

    if (current.step === "hour") {
      current.onSelectHour(angleToHour(angle, radiusRatio, INNER_RING_RATIO));
      return;
    }
    current.onSelectMinute(minuteAngleToValue(angle));
  }, []);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: selectAt,
        onPanResponderMove: selectAt,
        // A drag inside the dial must not be stolen by the parent ScrollView.
        onPanResponderTerminationRequest: () => false,
      }),
    // Stable on purpose: `selectAt` only ever reads the ref above.
    [selectAt],
  );

  const handAngle = step === "hour" ? (selectedValue % 12) * 30 : (selectedValue / 60) * 360;
  const handRingInner = step === "hour" && selectedValue >= 12;
  const handOffset = polarOffset(handAngle, handRingInner ? INNER_RADIUS : OUTER_RADIUS);
  const handLength = Math.max(10, Math.hypot(handOffset.x, handOffset.y));
  const handDegrees = (Math.atan2(handOffset.y, handOffset.x) * 180) / Math.PI;

  return (
    <View style={styles.wrapper} testID={testID}>
      <View
        ref={faceRef}
        onLayout={() => {
          measure();
          forceMeasure((tick) => tick + 1);
        }}
        {...panResponder.panHandlers}
        testID={`${testID ?? "time-picker"}-dial`}
        style={styles.face}
        accessibilityRole="adjustable"
        accessibilityLabel={
          step === "hour"
            ? `ساعت ${toPersianDigits(value.hour)}؛ با لمس یا کشیدن روی صفحهٔ ساعت تغییر می‌کند`
            : `دقیقهٔ ${toPersianDigits(value.minute)}؛ با لمس یا کشیدن روی صفحهٔ ساعت تغییر می‌کند`
        }
      >
        <View pointerEvents="none" style={styles.innerRing} />

        <View
          pointerEvents="none"
          style={[
            styles.hand,
            {
              width: handLength,
              marginStart: -handLength / 2,
              transform: [{ rotate: `${handDegrees}deg` }, { translateX: handLength / 2 }],
            },
          ]}
        />

        <View pointerEvents="none" style={styles.centerDot} />

        {points.map((point) => {
          const selected = point.value === selectedValue;
          const offset = polarOffset(
            point.angle,
            point.ring === "inner" ? INNER_RADIUS : OUTER_RADIUS,
          );
          return (
            <View
              key={`${step}-${point.value}`}
              style={[styles.pointWrap, { left: CENTER + offset.x, top: CENTER + offset.y }]}
            >
              <Pressable
                onPress={() =>
                  handlers.current.step === "hour"
                    ? handlers.current.onSelectHour(point.value)
                    : handlers.current.onSelectMinute(point.value)
                }
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={
                  step === "hour"
                    ? `ساعت ${toPersianDigits(point.value)}`
                    : `دقیقهٔ ${toPersianDigits(point.value)}`
                }
                style={({ pressed }) => [
                  styles.point,
                  selected && styles.pointSelected,
                  pressed && styles.pointPressed,
                ]}
              >
                <AppText variant="bodySm" color={selected ? "inverse" : "primary"} style={styles.pointText}>
                  {toPersianDigits(point.label)}
                </AppText>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    wrapper: { alignItems: "center", marginBottom: theme.spacing.md },

    face: {
      width: CLOCK_SIZE,
      height: CLOCK_SIZE,
      borderRadius: CLOCK_SIZE / 2,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      ...theme.shadows.md,
    },

    innerRing: {
      position: "absolute",
      left: (CLOCK_SIZE - INNER_RADIUS * 2) / 2,
      top: (CLOCK_SIZE - INNER_RADIUS * 2) / 2,
      width: INNER_RADIUS * 2,
      height: INNER_RADIUS * 2,
      borderRadius: INNER_RADIUS,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      opacity: 0.35,
    },

    // Rotated about its own center — which is the face center thanks to
    // `marginStart: -width/2` — and then pushed out along its own axis.
    hand: {
      position: "absolute",
      left: CENTER,
      top: CENTER - 1,
      height: 2,
      backgroundColor: theme.colors.action.primary,
      borderRadius: theme.radius.full,
      opacity: 0.5,
    },

    centerDot: {
      position: "absolute",
      left: CENTER - 5,
      top: CENTER - 5,
      width: 10,
      height: 10,
      borderRadius: theme.radius.pill, // perfect circle (was raw 5 = width/2)
      backgroundColor: theme.colors.action.primary,
    },

    pointWrap: {
      position: "absolute",
      marginStart: -LABEL_SIZE / 2,
      marginTop: -LABEL_SIZE / 2,
    },

    point: {
      width: LABEL_SIZE,
      height: LABEL_SIZE,
      borderRadius: LABEL_SIZE / 2,
      alignItems: "center",
      justifyContent: "center",
    },

    pointSelected: { backgroundColor: theme.colors.action.primary },
    pointPressed: { opacity: theme.motion.pressed.opacity },
    pointText: {
      textAlign: "center",
      fontWeight: fontWeights.semibold,
    },
  });
