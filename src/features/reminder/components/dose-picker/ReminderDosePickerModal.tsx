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
          <View style={styles.header}>
            <AppText variant="headingSm" weight="bold" align="right" style={styles.title}>
              مقدار مصرف
            </AppText>
          </View>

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
              hitSlop={8}
              style={({ pressed }) => [styles.textBtn, pressed && styles.pressed]}
            >
              <AppText variant="bodyMd" weight="bold" style={styles.cancelText}>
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
              hitSlop={8}
              style={({ pressed }) => [styles.textBtn, pressed && styles.pressed]}
            >
              <AppText variant="bodyMd" weight="bold" style={styles.confirmText}>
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
      padding: theme.spacing.md,
    },

    content: {
      gap: theme.spacing.sm,
      marginVertical: theme.spacing.sm,
    },

    header: {
      width: "100%",
      alignItems: "flex-end",
    },

    title: {
      color: theme.colors.text.primary,
      fontSize: 18,
      fontWeight: "700",
    },

    footer: {
      flexDirection: "row-reverse",
      justifyContent: "flex-start",
      alignItems: "center",
      gap: theme.spacing.lg,
      marginTop: theme.spacing.md,
      paddingHorizontal: theme.spacing.xs,
    },

    textBtn: {
      paddingVertical: 6,
      paddingHorizontal: 8,
    },

    cancelText: {
      color: "#8D3B2E",
      fontSize: 15,
      fontWeight: "700",
    },

    confirmText: {
      color: "#8D3B2E",
      fontSize: 15,
      fontWeight: "700",
    },

    pressed: {
      opacity: 0.6,
    },
  });
