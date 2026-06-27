import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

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

const CLOCK_SIZE = 260;
const RADIUS = 102;
const CENTER_DOT = 10;

function getPointStyle(angle: number) {
  const rad = ((angle - 90) * Math.PI) / 180;
  const x = Math.cos(rad) * RADIUS;
  const y = Math.sin(rad) * RADIUS;

  return {
    transform: [{ translateX: x }, { translateY: y }],
  };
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

  return (
    <View style={styles.wrapper}>
      <View style={styles.clockFace}>
        <View style={styles.centerDot} />

        {points.map((point) => {
          const selected = point.value === selectedValue;

          return (
            <View key={`${step}-${point.value}`} style={styles.absoluteCenter}>
              <Pressable
                onPress={() =>
                  step === "hour"
                    ? onSelectHour(point.value)
                    : onSelectMinute(point.value)
                }
                style={({ pressed }) => [
                  styles.point,
                  getPointStyle(point.angle),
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

      <AppText variant="captionMd" color="tertiary" style={styles.helper}>
        {step === "hour" ? "ساعت را انتخاب کنید" : "دقیقه را انتخاب کنید"}
      </AppText>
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
    },

    centerDot: {
      width: CENTER_DOT,
      height: CENTER_DOT,
      borderRadius: CENTER_DOT / 2,
      backgroundColor: theme.colors.action.primary,
    },

    absoluteCenter: {
      position: "absolute",
      left: "50%",
      top: "50%",
      marginLeft: -20,
      marginTop: -20,
    },

    point: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.primary,
      borderWidth: 1,
      borderColor: "transparent",
    },

    pointSelected: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },

    pointPressed: {
      opacity: theme.motion.pressed.opacity,
      transform: [{ scale: theme.motion.pressed.scale }],
    },

    pointText: {
      textAlign: "center",
    },

    helper: {
      marginTop: theme.spacing.md,
      textAlign: "center",
    },
  });
