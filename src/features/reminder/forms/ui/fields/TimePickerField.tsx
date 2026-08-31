import React, { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import type { TimeValue } from "@/src/features/treatment/types/timePicker";
import { formatTimeValue } from "@/src/features/treatment/utils/timePicker";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";
import { toPersianDigits } from "@/src/utils/digits";
import { ReminderTimePickerModal } from "../../../components/time-picker/ReminderTimePickerModal";
import { parseTimeOrNull, timeValueToString } from "../../utils/timeAdapter";
import { ReminderFieldWrapper } from "./ReminderFieldWrapper";

type Props = {
  label?: string;
  /** Stored value, exactly `"HH:mm"`. */
  value?: string | null;
  placeholder?: string;
  hint?: string;
  hintText?: string;
  error?: string;
  errorText?: string;
  disabled?: boolean;
  /** Self-contained mode: the field owns the dialog and writes the new time. */
  onChange?: (value: string) => void;
  /**
   * Parent-controlled mode: the screen owns the dialog (used where one dialog
   * edits several entries, e.g. the dose time list). When `onChange` is absent
   * the field renders no dialog of its own.
   */
  onPress?: () => void;
  testID?: string;
};

/**
 * Time field backed by {@link ReminderTimePickerModal}.
 *
 * There used to be two near-identical copies of this component (one under
 * `components/fields`, one under `forms/ui/fields`) that each accepted only part
 * of the props the wizard passed, which is why several wizard steps rendered a
 * non-interactive label. This is now the single implementation; the old path
 * re-exports it.
 */
export function TimePickerField({
  label,
  value,
  placeholder = "انتخاب ساعت",
  hint,
  hintText,
  error,
  errorText,
  disabled,
  onChange,
  onPress,
  testID,
}: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [open, setOpen] = useState(false);

  const parsed = parseTimeOrNull(value);
  const text = parsed ? toPersianDigits(formatTimeValue(parsed)) : null;
  const errorMessage = error ?? errorText;
  const hintTextValue = hint ?? hintText;
  // Only the parent-controlled mode suppresses the "tap to change" affordance
  // and the built-in dialog.
  const rendersOwnDialog = Boolean(onChange) && !onPress;

  const handlePress = useCallback(() => {
    if (disabled) return;
    if (onPress) {
      onPress();
      return;
    }
    if (onChange) setOpen(true);
  }, [disabled, onChange, onPress]);

  return (
    <ReminderFieldWrapper label={label} hint={hintTextValue} error={errorMessage}>
      <Pressable
        onPress={handlePress}
        disabled={disabled}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={
          text
            ? `${label ?? "ساعت"}: ${text}. برای تغییر دادن لمس کنید`
            : `${label ?? ""} ${placeholder}`.trim()
        }
        accessibilityValue={text ? { text } : undefined}
        style={({ pressed }) => [
          styles.field,
          { borderColor: errorMessage ? theme.colors.status.error : theme.colors.border.primary },
          pressed && !disabled && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        <View style={styles.iconBox}>
          <AppIcon
            name="Clock"
            size={theme.icons.sm}
            color={text ? theme.colors.action.primary : theme.colors.text.tertiary}
          />
        </View>

        <View style={styles.textBlock}>
          <AppText variant={text ? "headingMd" : "bodyMd"} color={text ? "primary" : "tertiary"}>
            {text ?? placeholder}
          </AppText>
          {rendersOwnDialog || onPress ? (
            <AppText variant="captionSm" color="tertiary">
              {text ? "برای تغییر، لمس کنید" : "ساعت مصرف را انتخاب کنید"}
            </AppText>
          ) : null}
        </View>

        <AppIcon name="ChevronLeft" size={theme.icons.sm} color={theme.colors.text.tertiary} />
      </Pressable>

      {rendersOwnDialog ? (
        <ReminderTimePickerModal
          visible={open}
          value={value ?? undefined}
          title={label ? `انتخاب ساعت — ${label}` : "انتخاب ساعت"}
          onCancel={() => setOpen(false)}
          onConfirm={(next: TimeValue) => {
            onChange?.(timeValueToString(next));
            setOpen(false);
          }}
        />
      ) : null}
    </ReminderFieldWrapper>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    field: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      minHeight: 56,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      backgroundColor: theme.colors.background.surface,
    },

    iconBox: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.background.secondary,
    },

    textBlock: { flex: 1, gap: 1 },

    pressed: { opacity: theme.motion.pressed.opacity },
    disabled: { opacity: 0.5 },
  });
