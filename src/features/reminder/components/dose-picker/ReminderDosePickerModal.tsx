import React, { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { Dialog } from "@/src/components/ui/Dialog";
import { AppText } from "@/src/components/ui/AppText";
import { fontWeights } from "@/src/constants/typography";

import {
  clampDoseValue,
  decrementDose,
  formatDoseValue,
  getSafeDoseStep,
  getSafeMaxDose,
  getSafeMinDose,
  incrementDose,
  parseDoseText,
  sanitizeDoseText,
} from "@/src/features/treatment/utils/dosePicker";

import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { DosePickerValueControl } from "./DosePickerValueControl";

type ReminderDosePickerModalProps = {
  visible: boolean;
  value?: number;
  unitLabel?: string;
  minValue?: number;
  maxValue?: number;
  step?: number;
  onCancel: () => void;
  onConfirm: (value: number) => void;
};

export function ReminderDosePickerModal({
  visible,
  value = 1,
  unitLabel,
  minValue = 1,
  maxValue,
  step = 1,
  onCancel,
  onConfirm,
}: ReminderDosePickerModalProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const safeMinValue = getSafeMinDose(minValue);
  const safeMaxValue = getSafeMaxDose(maxValue);
  const safeStep = getSafeDoseStep(step);

  const initialValue = clampDoseValue(value, safeMinValue, safeMaxValue);

  const [draftValue, setDraftValue] = useState<number>(initialValue);
  const [valueText, setValueText] = useState<string>(
    formatDoseValue(initialValue),
  );

  const [source, setSource] = useState({ visible: false, value, safeMinValue, safeMaxValue });
  if (source.visible !== visible || source.value !== value || source.safeMinValue !== safeMinValue || source.safeMaxValue !== safeMaxValue) {
    setSource({ visible, value, safeMinValue, safeMaxValue });
    if (visible) {
      const nextInitialValue = clampDoseValue(
        value,
        safeMinValue,
        safeMaxValue,
      );
      setDraftValue(nextInitialValue);
      setValueText(formatDoseValue(nextInitialValue));
    }
  }

  const disableDecrement = draftValue <= safeMinValue;
  const disableIncrement =
    safeMaxValue != null ? draftValue >= safeMaxValue : false;

  const handleChangeText = (text: string) => {
    const sanitized = sanitizeDoseText(text);
    setValueText(sanitized);

    if (sanitized.length > 0) {
      const parsed = parseDoseText(sanitized, safeMinValue, safeMaxValue);
      setDraftValue(parsed);
    }
  };

  const normalizeInput = () => {
    const parsed = parseDoseText(valueText, safeMinValue, safeMaxValue);
    setDraftValue(parsed);
    setValueText(formatDoseValue(parsed));
  };

  return (
    <Dialog visible={visible} onClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.dialogBody}>
          <View style={styles.content}>

            <DosePickerValueControl
              valueText={valueText}
              unitLabel={unitLabel}
              disableDecrement={disableDecrement}
              disableIncrement={disableIncrement}
              onPressDecrement={() => {
                const nextValue = decrementDose(
                  draftValue,
                  safeStep,
                  safeMinValue,
                );
                setDraftValue(nextValue);
                setValueText(formatDoseValue(nextValue));
              }}
              onPressIncrement={() => {
                const nextValue = incrementDose(
                  draftValue,
                  safeStep,
                  safeMaxValue,
                );
                setDraftValue(nextValue);
                setValueText(formatDoseValue(nextValue));
              }}
              onChangeText={handleChangeText}
              onBlur={normalizeInput}
            />
          </View>

          <View style={styles.footer}>
            <Pressable
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel="لغو"
              hitSlop={theme.accessibility.hitSlop}
              style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
            >
              <AppText variant="labelMd" color="secondary">
                لغو
              </AppText>
            </Pressable>

            <Pressable
              onPress={() => {
                const finalValue = parseDoseText(
                  valueText,
                  safeMinValue,
                  safeMaxValue,
                );
                onConfirm(finalValue);
              }}
              accessibilityRole="button"
              accessibilityLabel="تأیید"
              hitSlop={theme.accessibility.hitSlop}
              style={({ pressed }) => [
                styles.actionBtn,
                styles.confirmButton,
                pressed && styles.pressed,
              ]}
            >
              <AppText variant="labelMd" color="inverse" weight="bold">
                تأیید
              </AppText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Dialog>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    dialogBody: {
      padding: theme.spacing.sm,
    },

    content: {
      gap: theme.spacing.sm,
    },

    header: {
      width: "100%",
      alignItems: "flex-end",
    },

    title: {
      color: theme.colors.text.primary,
      fontSize: theme.typography.heading.lg.fontSize,
      marginHorizontal: theme.spacing.md,
    },

    footer: {
      flexDirection: "row",
      justifyContent: "flex-end",
      alignItems: "center",
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
      paddingHorizontal: theme.spacing.xs,
    },

    actionBtn: {
      minHeight: 38,
      minWidth: 64,
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
    },

    confirmButton: {
      backgroundColor: theme.colors.action.primary,
    },

    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
  });
