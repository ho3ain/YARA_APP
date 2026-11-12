import { AppIcon } from "@/src/components/ui/AppIcon";
import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";

import { Sheet } from "@/src/components/ui/Sheet";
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

  const [source, setSource] = useState({ selectedValue, visible: false });
  if (source.visible !== visible || source.selectedValue !== selectedValue) {
    setSource({ selectedValue, visible });
    if (visible) {
      setTempSelectedValue(selectedValue);
    }
  }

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
    <Sheet
      visible={visible}
      onClose={onClose}
      title="انتخاب واحد دارو"
      footer={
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
      }
    >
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
                      <AppIcon
                        name="CircleCheck"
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
    </Sheet>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({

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
