import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Meridiem, TimeValue } from "@/src/features/treatment/types/timePicker";
import {
    padTime,
    parseHourText,
    parseMinuteText,
    sanitizeHourText,
    sanitizeMinuteText,
} from "@/src/features/treatment/utils/timePicker";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

type TimePickerInputFieldsProps = {
  value: TimeValue;
  onChange: (value: TimeValue) => void;
  onSelectMeridiem: (meridiem: Meridiem) => void;
};

export function TimePickerInputFields({
  value,
  onChange,
  onSelectMeridiem,
}: TimePickerInputFieldsProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [hourText, setHourText] = useState(padTime(value.hour));
  const [minuteText, setMinuteText] = useState(padTime(value.minute));

  useEffect(() => {
    setHourText(padTime(value.hour));
    setMinuteText(padTime(value.minute));
  }, [value.hour, value.minute]);

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.inputBox}>
          <AppText
            variant="captionMd"
            color="tertiary"
            style={styles.inputLabel}
          >
            ساعت
          </AppText>
          <TextInput
            value={hourText}
            onChangeText={(text) => {
              const sanitized = sanitizeHourText(text);
              setHourText(sanitized);

              if (sanitized.length > 0) {
                onChange({
                  ...value,
                  hour: parseHourText(sanitized),
                });
              }
            }}
            onBlur={() => {
              const parsed = parseHourText(hourText);
              setHourText(padTime(parsed));
              onChange({
                ...value,
                hour: parsed,
              });
            }}
            keyboardType="number-pad"
            maxLength={2}
            style={styles.input}
            textAlign="center"
          />
        </View>

        <AppText variant="headingLg" style={styles.colon}>
          :
        </AppText>

        <View style={styles.inputBox}>
          <AppText
            variant="captionMd"
            color="tertiary"
            style={styles.inputLabel}
          >
            دقیقه
          </AppText>
          <TextInput
            value={minuteText}
            onChangeText={(text) => {
              const sanitized = sanitizeMinuteText(text);
              setMinuteText(sanitized);

              if (sanitized.length > 0) {
                onChange({
                  ...value,
                  minute: parseMinuteText(sanitized),
                });
              }
            }}
            onBlur={() => {
              const parsed = parseMinuteText(minuteText);
              setMinuteText(padTime(parsed));
              onChange({
                ...value,
                minute: parsed,
              });
            }}
            keyboardType="number-pad"
            maxLength={2}
            style={styles.input}
            textAlign="center"
          />
        </View>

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
      marginBottom: theme.spacing.lg,
      alignItems: "center",
    },

    row: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "center",
    },

    inputBox: {
      minWidth: 86,
      minHeight: 96,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
    },

    inputLabel: {
      marginBottom: theme.spacing.xs,
    },

    input: {
      minWidth: 48,
      fontSize: 28,
      color: theme.colors.text.primary,
      paddingVertical: theme.spacing.xs,
    },

    colon: {
      marginHorizontal: theme.spacing.sm,
      marginTop: 36,
      color: theme.colors.text.primary,
    },

    meridiemBox: {
      marginLeft: theme.spacing.md,
      borderRadius: theme.radius.lg,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      marginTop: 8,
    },

    meridiemHalf: {
      minWidth: 62,
      minHeight: 40,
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
