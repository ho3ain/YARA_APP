import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  StyleSheet,
  TextInput,
  View
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import {
  Meridiem,
  TimePickerMode,
  TimePickerStep,
  TimeValue,
} from "@/src/features/treatment/types/timePicker";
import {
  normalizeHour,
  normalizeMinute,
  padTime,
  sanitizeHourText,
  sanitizeMinuteText,
} from "@/src/features/treatment/utils/timePicker";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type TimePickerHeaderProps = {
  value: TimeValue;
  activeStep: TimePickerStep;
  mode: TimePickerMode;
  onPressHour: () => void;
  onPressMinute: () => void;
  onSelectMeridiem: (meridiem: Meridiem) => void;
  onChangeHour: (hour: number) => void;
  onChangeMinute: (minute: number) => void;
};

export function TimePickerHeader({
  value,
  activeStep,
  mode,
  onPressHour,
  onPressMinute,
  onSelectMeridiem,
  onChangeHour,
  onChangeMinute,
}: TimePickerHeaderProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [hourText, setHourText] = useState(padTime(value.hour));
  const [minuteText, setMinuteText] = useState(padTime(value.minute));

  useEffect(() => {
    setHourText(padTime(value.hour));
  }, [value.hour]);

  useEffect(() => {
    setMinuteText(padTime(value.minute));
  }, [value.minute]);

  const renderHour = () => {
    if (mode === "input") {
      return (
        <View style={styles.timeBox}>
          <TextInput
            value={hourText}
            onChangeText={(text) => {
              const sanitized = sanitizeHourText(text);
              setHourText(sanitized);

              if (sanitized.length > 0) {
                onChangeHour(normalizeHour(Number(sanitized)));
              }
            }}
            onBlur={() => {
              const nextHour = normalizeHour(Number(hourText || "12"));
              setHourText(padTime(nextHour));
              onChangeHour(nextHour);
            }}
            keyboardType="number-pad"
            maxLength={2}
            style={styles.input}
            textAlign="center"
            autoFocus={false}
            selectTextOnFocus
          />
        </View>
      );
    }

    return (
      <Pressable
        onPress={onPressHour}
        style={({ pressed }) => [
          styles.timeBox,
          activeStep === "hour" && styles.timeBoxActive,
          pressed && styles.pressed,
        ]}
      >
        <AppText
          variant="headingLg"
          color={activeStep === "hour" ? "inverse" : "primary"}
          style={styles.timeText}
        >
          {padTime(value.hour)}
        </AppText>
      </Pressable>
    );
  };

  const renderMinute = () => {
    if (mode === "input") {
      return (
        <View style={styles.timeBox}>
          <TextInput
            value={minuteText}
            onChangeText={(text) => {
              const sanitized = sanitizeMinuteText(text);
              setMinuteText(sanitized);

              if (sanitized.length > 0) {
                onChangeMinute(normalizeMinute(Number(sanitized)));
              }
            }}
            onBlur={() => {
              const nextMinute = normalizeMinute(Number(minuteText || "0"));
              setMinuteText(padTime(nextMinute));
              onChangeMinute(nextMinute);
            }}
            keyboardType="number-pad"
            maxLength={2}
            style={styles.input}
            textAlign="center"
            autoFocus={false}
            selectTextOnFocus
          />
        </View>
      );
    }

    return (
      <Pressable
        onPress={onPressMinute}
        style={({ pressed }) => [
          styles.timeBox,
          activeStep === "minute" && styles.timeBoxActive,
          pressed && styles.pressed,
        ]}
      >
        <AppText
          variant="headingLg"
          color={activeStep === "minute" ? "inverse" : "primary"}
          style={styles.timeText}
        >
          {padTime(value.minute)}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.timeRow}>
        {renderHour()}

        <AppText variant="headingLg" style={styles.colon}>
          :
        </AppText>

        {renderMinute()}

        <View style={styles.meridiemBox}>
          <Pressable
            onPress={() => onSelectMeridiem("AM")}
            style={({ pressed }) => [
              styles.meridiemHalf,
              value.meridiem === "AM" && styles.meridiemHalfActive,
              pressed && styles.pressed,
            ]}
          >
            <AppText
              variant="labelMd"
              color={value.meridiem === "AM" ? "inverse" : "primary"}
            >
              AM
            </AppText>
          </Pressable>

          <Pressable
            onPress={() => onSelectMeridiem("PM")}
            style={({ pressed }) => [
              styles.meridiemHalf,
              value.meridiem === "PM" && styles.meridiemHalfActive,
              pressed && styles.pressed,
            ]}
          >
            <AppText
              variant="labelMd"
              color={value.meridiem === "PM" ? "inverse" : "primary"}
            >
              PM
            </AppText>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      marginBottom: theme.spacing.lg,
    },

    timeRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
    },

    timeBox: {
      minWidth: 78,
      minHeight: 72,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    timeBoxActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },

    timeText: {
      textAlign: "center",
    },

    input: {
      minWidth: 48,
      fontSize: 32,
      fontWeight: "700",
      color: theme.colors.text.primary,
      paddingVertical: 0,
      paddingHorizontal: 0,
      textAlign: "center",
    },

    colon: {
      marginHorizontal: theme.spacing.sm,
      color: theme.colors.text.primary,
    },

    meridiemBox: {
      marginLeft: theme.spacing.md,
      borderRadius: theme.radius.lg,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
    },

    meridiemHalf: {
      minWidth: 62,
      minHeight: 36,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.sm,
    },

    meridiemHalfActive: {
      backgroundColor: theme.colors.action.primary,
    },

    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
  });
