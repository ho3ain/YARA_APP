import { AppText } from "@/src/components/ui/AppText";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { toPersianDigits } from "@/src/utils/digits";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ReminderFieldWrapper } from "./ReminderFieldWrapper";

type Props = {
  label?: string;
  value?: number | null;
  unit?: string;
  /** Alias used by the reminder sections. */
  unitLabel?: string;
  placeholder?: string;
  hint?: string;
  hintText?: string;
  error?: string;
  errorText?: string;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
};

/**
 * Read-only display of a numeric picker value (the dialog itself is opened by
 * the parent, which owns the wheel).
 *
 * Also used to be a bare `AppText weight="medium"` — `AppText` has no `weight`
 * prop, so the text rendered with default styling and the field had no label,
 * error or placeholder affordance at all.
 */
export function NumberPickerField({
  label,
  value,
  unit,
  unitLabel,
  placeholder = "انتخاب مقدار",
  hint,
  hintText,
  error,
  errorText,
  disabled,
  onPress,
  testID,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const hasValue = typeof value === "number" && Number.isFinite(value);
  const suffix = unit ?? unitLabel;
  const text = hasValue
    ? `${toPersianDigits(value)}${suffix ? ` ${suffix}` : ""}`
    : null;
  const message = error ?? errorText;

  return (
    <ReminderFieldWrapper label={label} hint={hint ?? hintText} error={message}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={text ? `${label ?? "مقدار"}: ${text}` : `${label ?? ""} ${placeholder}`.trim()}
        style={({ pressed }) => [
          styles.field,
          { borderColor: message ? theme.colors.status.error : theme.colors.border.primary },
          pressed && !disabled && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        <View style={styles.valueContainer}>
          <AppText variant={hasValue ? "headingMd" : "bodyMd"} color={hasValue ? "primary" : "tertiary"}>
            {text ?? placeholder}
          </AppText>
        </View>
      </Pressable>
    </ReminderFieldWrapper>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    field: {
      minHeight: 56,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      backgroundColor: theme.colors.background.surface,
      justifyContent: "center",
    },

    valueContainer: { alignItems: "flex-start" },

    pressed: { opacity: theme.motion.pressed.opacity },
    disabled: { opacity: 0.5 },
  });
