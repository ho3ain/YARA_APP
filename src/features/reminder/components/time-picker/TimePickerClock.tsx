import React, { useMemo } from "react";
import {
  GestureResponderEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import {
  ClockPoint,
  TimePickerStep,
  TimeValue,
} from "@/src/features/treatment/types/timePicker";
import {
  getHourClockPoints,
  getMinuteClockPoints,
} from "@/src/features/treatment/utils/timePicker";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type TimePickerClockProps = {
  value: TimeValue;
  step: TimePickerStep;
  onSelectHour: (hour: number) => void;
  onSelectMinute: (minute: number) => void;
};

const CLOCK_SIZE = 272;
const LABEL_SIZE = 38;
const OUTER_RADIUS = 108;
const HAND_LENGTH = 84;
const CENTER_DOT = 12;
const CLOCK_CENTER = CLOCK_SIZE / 2;

function getPolarOffset(angle: number, radius: number) {
  const rad = ((angle - 90) * Math.PI) / 180;
  return {
    x: Math.cos(rad) * radius,
    y: Math.sin(rad) * radius,
  };
}

function getAngleFromTouch(x: number, y: number) {
  const dx = x - CLOCK_CENTER;
  const dy = y - CLOCK_CENTER;
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (angle < 0) angle += 360;
  return angle;
}

function getNearestPoint(points: ClockPoint[], angle: number) {
  let nearest = points[0];
  let minDiff = Number.POSITIVE_INFINITY;

  for (const point of points) {
    const rawDiff = Math.abs(point.angle - angle);
    const diff = Math.min(rawDiff, 360 - rawDiff);

    if (diff < minDiff) {
      minDiff = diff;
      nearest = point;
    }
  }

  return nearest;
}

export function TimePickerClock({
  value,
  step,
  onSelectHour,
  onSelectMinute,
}: TimePickerClockProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const points: ClockPoint[] = useMemo(() => {
    return step === "hour" ? getHourClockPoints() : getMinuteClockPoints();
  }, [step]);

  const selectedValue = step === "hour" ? value.hour : value.minute;
  const selectedPoint = points.find((point) => point.value === selectedValue);

  const handleTouch = (event: GestureResponderEvent) => {
    const { locationX, locationY } = event.nativeEvent;
    const angle = getAngleFromTouch(locationX, locationY);
    const nearestPoint = getNearestPoint(points, angle);

    if (step === "hour") {
      onSelectHour(nearestPoint.value);
    } else {
      onSelectMinute(nearestPoint.value);
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: handleTouch,
        onPanResponderMove: handleTouch,
      }),
    [points, step],
  );

  const handGeometry = useMemo(() => {
    if (!selectedPoint) return null;

    const offset = getPolarOffset(selectedPoint.angle, HAND_LENGTH);
    const length = Math.sqrt(offset.x * offset.x + offset.y * offset.y);
    const angle = Math.atan2(offset.y, offset.x);

    return {
      length,
      angle,
    };
  }, [selectedPoint]);

  return (
    <View style={styles.wrapper}>
      <View style={styles.clockFace} {...panResponder.panHandlers}>
        <View style={styles.innerRing} />

        {handGeometry ? (
          <View
            pointerEvents="none"
            style={[
              styles.hand,
              {
                width: handGeometry.length,
                transform: [{ rotateZ: `${handGeometry.angle}rad` }],
              },
            ]}
          />
        ) : null}

        <View style={styles.centerDot} pointerEvents="none" />

        {points.map((point) => {
          const selected = point.value === selectedValue;
          const offset = getPolarOffset(point.angle, OUTER_RADIUS);

          return (
            <View
              key={`${step}-${point.value}`}
              style={[
                styles.absoluteCenter,
                {
                  transform: [
                    { translateX: offset.x },
                    { translateY: offset.y },
                  ],
                },
              ]}
            >
              <Pressable
                onPress={() =>
                  step === "hour"
                    ? onSelectHour(point.value)
                    : onSelectMinute(point.value)
                }
                style={({ pressed }) => [
                  styles.point,
                  selected && styles.pointSelected,
                  pressed && styles.pointPressed,
                ]}
              >
                <AppText
                  variant="bodyMd"
                  color={selected ? "inverse" : "primary"}
                  style={styles.pointText}
                >
                  {point.label}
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
    wrapper: {
      alignItems: "center",
      marginBottom: theme.spacing.lg,
    },

    clockFace: {
      width: CLOCK_SIZE,
      height: CLOCK_SIZE,
      borderRadius: CLOCK_SIZE / 2,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      ...theme.shadows.md,
    },

    innerRing: {
      position: "absolute",
      width: CLOCK_SIZE - 44,
      height: CLOCK_SIZE - 44,
      borderRadius: (CLOCK_SIZE - 44) / 2,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      opacity: 0.35,
    },

    hand: {
      position: "absolute",
      left: CLOCK_CENTER,
      top: CLOCK_CENTER - 1,
      height: 2,
      backgroundColor: theme.colors.action.primary,
      borderRadius: theme.radius.full,
      transformOrigin: "left center",
    },

    centerDot: {
      position: "absolute",
      left: CLOCK_CENTER - CENTER_DOT / 2,
      top: CLOCK_CENTER - CENTER_DOT / 2,
      width: CENTER_DOT,
      height: CENTER_DOT,
      borderRadius: CENTER_DOT / 2,
      backgroundColor: theme.colors.action.primary,
      zIndex: 3,
    },

    absoluteCenter: {
      position: "absolute",
      left: "50%",
      top: "50%",
      marginLeft: -(LABEL_SIZE / 2),
      marginTop: -(LABEL_SIZE / 2),
    },

    point: {
      width: LABEL_SIZE,
      height: LABEL_SIZE,
      borderRadius: LABEL_SIZE / 2,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
    },

    pointSelected: {
      backgroundColor: theme.colors.action.primary,
    },

    pointPressed: {
      opacity: theme.motion.pressed.opacity,
      transform: [{ scale: theme.motion.pressed.scale }],
    },

    pointText: {
      textAlign: "center",
      fontWeight: "600",
    },
  });
