import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import {
    Meridiem,
    TimePickerStep,
    TimeValue,
} from "@/src/features/treatment/types/timePicker";
import { padTime } from "@/src/features/treatment/utils/timePicker";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type TimePickerHeaderProps = {
  value: TimeValue;
  activeStep: TimePickerStep;
  onPressHour: () => void;
  onPressMinute: () => void;
  onSelectMeridiem: (meridiem: Meridiem) => void;
};

export function TimePickerHeader({
  value,
  activeStep,
  onPressHour,
  onPressMinute,
  onSelectMeridiem,
}: TimePickerHeaderProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.timeRow}>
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

        <AppText variant="headingLg" style={styles.colon}>
          :
        </AppText>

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
