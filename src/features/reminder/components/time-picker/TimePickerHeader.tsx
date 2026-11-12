import React, { useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { fontWeights } from "@/src/constants/typography";
import { resolveFontFamily } from "@/src/constants/fonts";
import type {
  TimePickerMode,
  TimePickerStep,
  TimeValue,
} from "@/src/features/treatment/types/timePicker";
import {
  dayPartLabelFa,
  formatTimeValue,
  normalizeHour,
  normalizeMinute,
  padTime,
  parseHourText,
  parseMinuteText,
  sanitizeTimeText,
} from "@/src/features/treatment/utils/timePicker";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";

type Props = {
  value: TimeValue;
  activeStep: TimePickerStep;
  mode: TimePickerMode;
  onPressHour: () => void;
  onPressMinute: () => void;
  onChangeHour: (hour: number) => void;
  onChangeMinute: (minute: number) => void;
  disabled?: boolean;
};

/**
 * The `HH:mm` readout, in 24-hour form with Persian digits.
 *
 * The two fields are the step switch (tap the minute to edit minutes) *and* the
 * keyboard entry, so there is one visible source of truth. Typing is normalised
 * on every change (not only on blur), which is what kept the old version out of
 * sync with the clock: the clock showed 08 while the field still held "0".
 */
export function TimePickerHeader({
  value,
  activeStep,
  mode,
  onPressHour,
  onPressMinute,
  onChangeHour,
  onChangeMinute,
  disabled,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [hourText, setHourText] = useState(padTime(value.hour));
  const [minuteText, setMinuteText] = useState(padTime(value.minute));
  const minuteInput = useRef<TextInput>(null);

  const [source, setSource] = useState({ hour: value.hour, minute: value.minute });
  if (source.hour !== value.hour || source.minute !== value.minute) {
    setSource({ hour: value.hour, minute: value.minute });
    if (source.hour !== value.hour) setHourText(padTime(value.hour));
    if (source.minute !== value.minute) setMinuteText(padTime(value.minute));
  }

  const renderField = (
    which: "hour" | "minute",
    text: string,
    setText: (next: string) => void,
    active: boolean,
    onPress: () => void,
  ) => {
    if (mode === "input") {
      return (
        <View style={[styles.box, styles.boxActive]}>
          <TextInput
            value={text}
            onChangeText={(raw) => {
              const digits = sanitizeTimeText(raw);
              setText(digits);
              if (digits.length === 0) return;
              if (which === "hour") {
                onChangeHour(parseHourText(digits));
                // Two typed digits means the hour is done: move on, the way a
                // keyboard user expects instead of hunting for the next field.
                if (digits.length === 2) minuteInput.current?.focus();
              } else {
                onChangeMinute(parseMinuteText(digits));
              }
            }}
            onFocus={() => (which === "hour" ? onPressHour() : onPressMinute())}
            onBlur={() => {
              if (which === "hour") setText(padTime(normalizeHour(parseHourText(text))));
              else setText(padTime(normalizeMinute(parseMinuteText(text))));
            }}
            keyboardType="number-pad"
            returnKeyType="done"
            maxLength={2}
            selectTextOnFocus
            rejectResponderTermination
            style={styles.input}
            textAlign="center"
            accessibilityLabel={which === "hour" ? "ساعت" : "دقیقه"}
            editable={!disabled}
            ref={which === "minute" ? minuteInput : undefined}
          />
        </View>
      );
    }

    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${which === "hour" ? "ویرایش ساعت" : "ویرایش دقیقه"}: ${toPersianDigits(text)}`}
        style={({ pressed }) => [
          styles.box,
          active && styles.boxActive,
          pressed && styles.pressed,
        ]}
      >
        <AppText
          variant="headingMd"
          color={active ? "inverse" : "primary"}
          style={styles.boxText}
          testID={`time-picker-${which}`}
        >
          {toPersianDigits(text)}
        </AppText>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {renderField("hour", hourText, setHourText, activeStep === "hour", onPressHour)}

        <AppText variant="headingMd" color="secondary" style={[styles.colon, styles.colonText]} accessibilityElementsHidden>
          :
        </AppText>

        {renderField("minute", minuteText, setMinuteText, activeStep === "minute", onPressMinute)}
      </View>

      <AppText variant="captionMd" color="tertiary" align="center" testID="time-picker-hint">
        {`${toPersianDigits(formatTimeValue(value))} · ${dayPartLabelFa(value.hour)}`}
      </AppText>
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: { alignItems: "center", marginBottom: theme.spacing.md, gap: theme.spacing.xs },

    row: { flexDirection: "row", alignItems: "center", justifyContent: "center" },

    box: {
      minWidth: 84,
      minHeight: 64,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    boxActive: {
      backgroundColor: theme.colors.action.primary,
      borderColor: theme.colors.action.primary,
    },

    boxText: {
      textAlign: "center",
      fontSize: theme.typography.display.md.fontSize,
      fontFamily: resolveFontFamily(
        "persian",
        theme.typography.display.md.fontWeight,
      ),
      fontWeight: fontWeights.semibold,
      fontVariant: ["tabular-nums"],
    },
    colonText: { fontSize: theme.typography.display.md.fontSize },

    input: {
      minWidth: 52,
      fontSize: theme.typography.display.md.fontSize,
      fontFamily: resolveFontFamily(
        "persian",
        theme.typography.display.md.fontWeight,
      ),
      fontWeight: fontWeights.semibold,
      color: theme.colors.text.primary,
      paddingVertical: 0,
      paddingHorizontal: 0,
      textAlign: "center",
      fontVariant: ["tabular-nums"],
    },

    colon: { marginHorizontal: theme.spacing.sm, marginBottom: theme.spacing.xs },

    pressed: { opacity: theme.motion.pressed.opacity },
  });
