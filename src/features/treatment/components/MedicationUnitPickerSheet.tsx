import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import {
    MEDICATION_UNIT_OPTIONS,
    MedicationUnitOption,
} from "../constants/medicationUnits";

type MedicationUnitPickerSheetProps = {
  visible: boolean;
  selectedValue?: string;
  onClose: () => void;
  onConfirm: (unit: MedicationUnitOption) => void;
};

export function MedicationUnitPickerSheet({
  visible,
  selectedValue,
  onClose,
  onConfirm,
}: MedicationUnitPickerSheetProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [tempSelectedValue, setTempSelectedValue] = useState<
    string | undefined
  >(selectedValue);

  useEffect(() => {
    if (visible) {
      setTempSelectedValue(selectedValue);
    }
  }, [selectedValue, visible]);

  const selectedOption = MEDICATION_UNIT_OPTIONS.find(
    (item) => item.value === tempSelectedValue,
  );

  const handleConfirm = () => {
    if (!selectedOption) {
      return;
    }

    onConfirm(selectedOption);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View style={styles.sheet}>
          <View style={styles.handle} />

          <AppText variant="labelLg" weight="bold" style={styles.title}>
            انتخاب واحد دارو
          </AppText>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {MEDICATION_UNIT_OPTIONS.map((item) => {
              const isSelected = item.value === tempSelectedValue;

              return (
                <Pressable
                  key={item.id}
                  onPress={() => setTempSelectedValue(item.value)}
                  style={({ pressed }) => [
                    styles.optionRow,
                    isSelected && styles.optionRowSelected,
                    pressed && styles.optionRowPressed,
                  ]}
                >
                  <View style={styles.optionContent}>
                    <AppText
                      variant="bodyMd"
                      weight={isSelected ? "bold" : "medium"}
                      style={[
                        styles.optionLabel,
                        isSelected && styles.optionLabelSelected,
                      ]}
                    >
                      {item.label}
                    </AppText>

                    {isSelected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={theme.icons.lg}
                        color={theme.colors.action.primary}
                      />
                    ) : (
                      <View style={styles.checkPlaceholder} />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            onPress={handleConfirm}
            disabled={!selectedOption}
            style={({ pressed }) => [
              styles.confirmButton,
              pressed && styles.confirmButtonPressed,
              !selectedOption && styles.confirmButtonDisabled,
            ]}
          >
            <AppText
              variant="bodyMd"
              weight="bold"
              style={styles.confirmButtonText}
            >
              تأیید
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(15, 23, 42, 0.28)",
    },

    backdrop: {
      flex: 1,
    },

    sheet: {
      backgroundColor: theme.colors.background.surface,
      borderTopLeftRadius: theme.radius["2xl"],
      borderTopRightRadius: theme.radius["2xl"],
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xl,
      ...theme.shadows.lg,
    },

    handle: {
      alignSelf: "center",
      width: 48,
      height: 5,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.border.primary,
      marginBottom: theme.spacing.lg,
    },

    title: {
      color: theme.colors.text.primary,
      textAlign: "center",
      marginBottom: theme.spacing.lg,
    },

    list: {
      maxHeight: 360,
    },

    listContent: {
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.lg,
    },

    optionRow: {
      minHeight: 52,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.primary,
      paddingHorizontal: theme.spacing.lg,
      justifyContent: "center",
    },

    optionRowSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },

    optionRowPressed: {
      opacity: theme.motion.pressed.opacity,
    },

    optionContent: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },

    optionLabel: {
      color: theme.colors.text.primary,
      textAlign: "right",
      flex: 1,
    },

    optionLabelSelected: {
      color: theme.colors.action.primaryDark,
    },

    checkPlaceholder: {
      width: theme.icons.lg,
      height: theme.icons.lg,
    },

    confirmButton: {
      height: 56,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
      marginTop: theme.spacing.md,
    },

    confirmButtonPressed: {
      backgroundColor: theme.colors.action.primaryPressed,
    },

    confirmButtonDisabled: {
      backgroundColor: theme.colors.action.disabled,
    },

    confirmButtonText: {
      color: theme.colors.text.inverse,
    },
  });
