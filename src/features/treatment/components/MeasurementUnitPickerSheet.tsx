import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Sheet } from "@/src/components/ui/Sheet";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

export const COMPREHENSIVE_MEASUREMENT_UNITS: { code: string; label: string }[] = [
  { code: "%", label: "% (درصد)" },
  { code: "mg/dl", label: "mg/dl (میلی‌گرم بر دسی‌لیتر)" },
  { code: "mmHg", label: "mmHg (میلی‌متر جیوه)" },
  { code: "bpm", label: "bpm (ضربان در دقیقه)" },
  { code: "kg", label: "kg (کیلوگرم)" },
  { code: "°C", label: "°C (درجه سانتی‌گراد)" },
  { code: "mmol/l", label: "mmol/l (میلی‌مول بر لیتر)" },
  { code: "g/dl", label: "g/dl (گرم بر دسی‌لیتر)" },
  { code: "g/l", label: "g/l (گرم بر لیتر)" },
  { code: "mg", label: "mg (میلی‌گرم)" },
  { code: "mcg", label: "mcg (میکروگرم)" },
  { code: "IU", label: "IU (واحد بین‌المللی)" },
  { code: "ml", label: "ml (میلی‌لیتر)" },
  { code: "L", label: "L (لیتر)" },
  { code: "cm", label: "cm (سانتی‌متر)" },
  { code: "steps", label: "steps (قدم)" },
  { code: "cal", label: "cal (کالری)" },
  { code: "breaths/min", label: "breaths/min (تنفس در دقیقه)" },
  { code: "min", label: "min (دقیقه)" },
  { code: "sec", label: "sec (ثانیه)" },
  { code: "cells/میکرولیتر", label: "سلول بر میکرولیتر" },
  { code: "cigarette", label: "نخ سیگار" },
  { code: "lb", label: "lb (پوند)" },
  { code: "in", label: "in (اینچ)" },
  { code: "°F", label: "°F (درجه فارنهایت)" },
  { code: "عدد", label: "عدد" },
  { code: "بار", label: "بار" },
];

type MeasurementUnitPickerSheetProps = {
  visible: boolean;
  selectedValue?: string;
  allowedUnits?: string[];
  onClose: () => void;
  onConfirm: (unitCode: string) => void;
};

export function MeasurementUnitPickerSheet({
  visible,
  selectedValue,
  allowedUnits,
  onClose,
  onConfirm,
}: MeasurementUnitPickerSheetProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [tempSelectedValue, setTempSelectedValue] = useState<string | undefined>(
    selectedValue,
  );

  const [source, setSource] = useState({ selectedValue, visible: false });
  if (source.visible !== visible || source.selectedValue !== selectedValue) {
    setSource({ selectedValue, visible });
    if (visible) {
      setTempSelectedValue(selectedValue);
    }
  }

  const units = useMemo(() => {
    if (!allowedUnits || allowedUnits.length === 0) {
      return COMPREHENSIVE_MEASUREMENT_UNITS;
    }
    return COMPREHENSIVE_MEASUREMENT_UNITS.filter((u) =>
      allowedUnits.includes(u.code),
    );
  }, [allowedUnits]);

  const handleConfirm = () => {
    if (!tempSelectedValue) return;
    onConfirm(tempSelectedValue);
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="انتخاب واحد اندازه‌گیری"
      footer={
        <Pressable
          onPress={handleConfirm}
          disabled={!tempSelectedValue}
          style={({ pressed }) => [
            styles.confirmButton,
            pressed && styles.confirmButtonPressed,
            !tempSelectedValue && styles.confirmButtonDisabled,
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
        {units.map((item) => {
          const isSelected = item.code === tempSelectedValue;

          return (
            <Pressable
              key={item.code}
              onPress={() => setTempSelectedValue(item.code)}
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
      color: theme.colors.action.primary,
    },
    checkPlaceholder: {
      width: theme.icons.lg,
      height: theme.icons.lg,
    },
    confirmButton: {
      minHeight: 48,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
      marginHorizontal: theme.spacing.lg,
      marginBottom: theme.spacing.xs,
    },
    confirmButtonPressed: {
      opacity: theme.motion.pressed.opacity,
    },
    confirmButtonDisabled: {
      backgroundColor: theme.colors.action.disabled,
    },
    confirmButtonText: {
      color: theme.colors.text.inverted,
    },
  });
