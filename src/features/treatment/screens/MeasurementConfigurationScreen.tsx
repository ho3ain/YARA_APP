import React, { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { Dialog } from "@/src/components/ui/Dialog";
import { MedicationWizardProgress } from "@/src/features/reminder/components/medication/MedicationWizardProgress";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { MedicationSelectionHeader } from "../components/MedicationSelectionHeader";

export const COMPREHENSIVE_MEASUREMENT_UNITS = [
  "%",
  "bpm",
  "breaths/min",
  "cal",
  "cells/میکرولیتر",
  "cigarette",
  "cm",
  "g/dl",
  "g/l",
  "in",
  "IU",
  "kg",
  "lb",
  "L",
  "mcg",
  "mg",
  "mg/dl",
  "min",
  "ml",
  "mmHg",
  "mmol/l",
  "sec",
  "steps",
  "°C",
  "°F",
  "عدد",
  "بار",
];

export function MeasurementConfigurationScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation =
    useNavigation<NativeStackNavigationProp<TreatmentStackParamList>>();
  const route = useRoute<any>();

  const {
    definitionId,
    displayName = "",
    valueType = "single",
    defaultUnitCode = "%",
    allowedUnitCodes = COMPREHENSIVE_MEASUREMENT_UNITS,
    isCustom = true,
    recipientId,
    recipientName,
  } = route.params ?? {};

  const [customName, setCustomName] = useState(isCustom ? (displayName || "") : displayName);
  const [selectedUnit, setSelectedUnit] = useState(defaultUnitCode || "%");
  const [unitDialogOpen, setUnitDialogOpen] = useState(false);

  const effectiveName = isCustom ? customName.trim() : displayName.trim();
  const isFormValid = effectiveName.length > 0;

  const handleContinue = () => {
    if (!isFormValid) return;

    const details: any = {
      definitionId: isCustom ? undefined : definitionId,
      displayName: effectiveName,
      valueType,
      unitCode: selectedUnit,
      allowedUnitCodes: COMPREHENSIVE_MEASUREMENT_UNITS,
      ...(isCustom ? { isCustom: true } : {}),
    };

    if (isCustom && recipientId) {
      navigation.navigate(Routes.Reminder.Pattern, {
        targetType: "measurement",
        measurementDetails: details,
        recipientId,
        recipientName,
      });
    } else {
      navigation.navigate(Routes.Treatment.MeasurementRecipient, {
        measurementDetails: details,
      });
    }
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <MedicationSelectionHeader
        title="افزودن"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Name input - No top label, placeholder is "نام شاخص" */}
        <View style={styles.fieldGroup}>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.colors.background.surface,
                color: theme.colors.text.primary,
                borderColor: theme.colors.border.primary,
              },
            ]}
            placeholder="نام شاخص"
            placeholderTextColor={theme.colors.text.tertiary}
            value={customName}
            onChangeText={setCustomName}
            returnKeyType="done"
            autoFocus={isCustom && !customName}
          />
        </View>

        {/* Unit Selection Row - Label on Right, Value on Left with Dropdown Trigger */}
        <View style={styles.fieldGroup}>
          <Pressable
            onPress={() => setUnitDialogOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`انتخاب واحد اندازه‌گیری، مقدار فعلی ${selectedUnit}`}
            style={({ pressed }) => [
              styles.unitSelectorRow,
              pressed && styles.pressed,
            ]}
          >
            {/* Right side in RTL: Label */}
            <AppText variant="bodyMd" weight="medium" style={styles.unitLabel}>
              واحد اندازه‌گیری
            </AppText>

            {/* Left side in RTL: Selected Unit + Chevron */}
            <View style={styles.unitValueGroup}>
              <AppText variant="bodyMd" weight="bold" color="primary">
                {selectedUnit}
              </AppText>
              <AppIcon
                name="ChevronDown"
                size={theme.icons.sm}
                color={theme.colors.text.tertiary}
              />
            </View>
          </Pressable>
        </View>
      </ScrollView>

      {/* Pinned Bottom Footer */}
      <View style={styles.footer}>
        <Button
          title="ادامه"
          onPress={handleContinue}
          disabled={!isFormValid}
          fullWidth
        />
        <MedicationWizardProgress
          step={1}
          total={3}
          label="پیشرفت ثبت اندازه‌گیری"
        />
      </View>

      {/* Comprehensive Units Dialog Popup */}
      <Dialog
        visible={unitDialogOpen}
        title="انتخاب واحد اندازه‌گیری"
        onClose={() => setUnitDialogOpen(false)}
      >
        <ScrollView style={styles.dialogScroll} showsVerticalScrollIndicator={true}>
          <View style={styles.unitList}>
            {COMPREHENSIVE_MEASUREMENT_UNITS.map((unit) => {
              const isSelected = unit === selectedUnit;
              return (
                <Pressable
                  key={unit}
                  onPress={() => {
                    setSelectedUnit(unit);
                    setUnitDialogOpen(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityLabel={unit}
                  accessibilityState={{ checked: isSelected }}
                  style={({ pressed }) => [
                    styles.dialogUnitRow,
                    isSelected && styles.dialogUnitRowSelected,
                    pressed && styles.pressed,
                  ]}
                >
                  <AppText
                    variant="bodyMd"
                    weight={isSelected ? "bold" : "regular"}
                    style={{
                      color: isSelected
                        ? theme.colors.action.primary
                        : theme.colors.text.primary,
                    }}
                  >
                    {unit}
                  </AppText>
                  {isSelected ? (
                    <AppIcon
                      name="Check"
                      size={theme.icons.sm}
                      color={theme.colors.action.primary}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </Dialog>
    </Screen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    scroll: {
      flex: 1,
    },
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.lg,
      paddingBottom: theme.layout.footerClearance + 20,
    },
    fieldGroup: {
      marginBottom: theme.spacing.md,
    },
    input: {
      minHeight: 52,
      borderWidth: 1,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
      fontSize: 16,
      textAlign: "right",
    },
    unitSelectorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 52,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      borderRadius: theme.radius.md,
      paddingHorizontal: theme.spacing.md,
    },
    unitLabel: {
      color: theme.colors.text.primary,
    },
    unitValueGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
    footer: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xs,
      paddingBottom: Platform.OS === "ios" ? theme.spacing.sm : 6,
    },
    dialogScroll: {
      maxHeight: 340,
    },
    unitList: {
      paddingVertical: theme.spacing.xs,
    },
    dialogUnitRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    dialogUnitRowSelected: {
      backgroundColor: theme.colors.action.primarySoft,
      borderRadius: theme.radius.sm,
    },
  });
}
