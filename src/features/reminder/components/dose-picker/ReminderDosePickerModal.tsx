import React, { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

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

  useEffect(() => {
    if (visible) {
      const nextInitialValue = clampDoseValue(
        value,
        safeMinValue,
        safeMaxValue,
      );
      setDraftValue(nextInitialValue);
      setValueText(formatDoseValue(nextInitialValue));
    }
  }, [visible, value, safeMinValue, safeMaxValue]);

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
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={styles.backdrop} onPress={onCancel} />

        <View style={styles.modalCard}>
          <View style={styles.content}>
            <View style={styles.header}>
              <AppText variant="titleSm" style={styles.title}>
                دوز
              </AppText>
            </View>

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
              compact
            />
          </View>

          <View style={styles.footer}>
            <Pressable onPress={onCancel} hitSlop={theme.accessibility.hitSlop}>
              <AppText style={styles.cancelText}>لغو</AppText>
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
              hitSlop={theme.accessibility.hitSlop}
            >
              <AppText style={styles.confirmText}>تأیید</AppText>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.3)",
      justifyContent: "center",
      padding: theme.spacing.lg,
    },

    backdrop: {
      ...StyleSheet.absoluteFillObject,
    },

    modalCard: {
      width: "100%",
      maxWidth: 300,
      alignSelf: "center",
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.sm,
      overflow: "visible",
    },

    content: {
      gap: theme.spacing.md,
    },

    header: {
      width: "100%",
      alignItems: "flex-end",
    },

    title: {
      color: theme.colors.text.primary,
      fontSize: 24,
      marginHorizontal: 12,
    },

    footer: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: theme.spacing.lg,
      marginTop: theme.spacing.sm,
      padding: 12,
    },

    confirmText: {
      color: theme.colors.action.primary,
      fontWeight: "600",
      marginHorizontal: 8,
    },

    cancelText: {
      color: theme.colors.status.error,
      marginHorizontal: 8,
    },
  });
