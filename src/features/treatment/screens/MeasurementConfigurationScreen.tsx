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

const DEFAULT_CUSTOM_UNITS = [
  "mg/dL",
  "mmHg",
  "bpm",
  "kg",
  "°C",
  "%",
  "mmol/L",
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
    defaultUnitCode = "mg/dL",
    allowedUnitCodes = DEFAULT_CUSTOM_UNITS,
    supportsGoal = true,
    isCustom = false,
    recipientId,
    recipientName,
  } = route.params ?? {};

  const [customName, setCustomName] = useState(displayName);
  const [selectedUnit, setSelectedUnit] = useState(defaultUnitCode);
  const [unitDialogOpen, setUnitDialogOpen] = useState(false);

  const [targetMin, setTargetMin] = useState("");
  const [targetMax, setTargetMax] = useState("");
  const [targetValue, setTargetValue] = useState("");

  const effectiveName = isCustom ? customName.trim() : displayName;
  const isFormValid = !isCustom || effectiveName.length > 0;

  const handleContinue = () => {
    if (!isFormValid) return;

    let targetConfig = undefined;
    if (supportsGoal) {
      if (valueType === "compound" && (targetMin || targetMax)) {
        targetConfig = { min: targetMin, max: targetMax };
      } else if (valueType === "single" && targetValue) {
        targetConfig = { value: targetValue };
      }
    }

    const details: any = {
      definitionId: isCustom ? undefined : definitionId,
      displayName: effectiveName || displayName,
      valueType,
      unitCode: isCustom ? selectedUnit : defaultUnitCode,
      allowedUnitCodes: isCustom ? allowedUnitCodes : allowedUnitCodes,
      targetConfig,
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
        title={isCustom ? "تنظیم اندازه‌گیری دلخواه" : `پیکربندی ${displayName}`}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleSection}>
          <AppText
            variant="headingMd"
            weight="bold"
            numberOfLines={1}
            style={styles.title}
          >
            {isCustom
              ? "مشخصات شاخص اندازه‌گیری"
              : `پیکربندی ${displayName}`}
          </AppText>
        </View>

        {isCustom ? (
          <View style={styles.fieldGroup}>
            <AppText variant="bodyMd" weight="medium" style={styles.label}>
              نام شاخص سلامت
            </AppText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.background.surface,
                  color: theme.colors.text.primary,
                  borderColor: theme.colors.border.primary,
                },
              ]}
              placeholder="مثلاً قند خون ناشتا، دمای بدن، ..."
              placeholderTextColor={theme.colors.text.tertiary}
              value={customName}
              onChangeText={setCustomName}
              returnKeyType="done"
            />
          </View>
        ) : null}

        <View style={styles.fieldGroup}>
          <AppText variant="bodyMd" weight="medium" style={styles.label}>
            واحد اندازه‌گیری
          </AppText>
          {isCustom ? (
            <Pressable
              onPress={() => setUnitDialogOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`انتخاب واحد اندازه‌گیری، مقدار فعلی ${selectedUnit}`}
              style={({ pressed }) => [
                styles.pickerButton,
                pressed && styles.pickerButtonPressed,
              ]}
            >
              <AppIcon
                name="ChevronDown"
                size={theme.icons.md}
                color={theme.colors.text.tertiary}
              />
              <AppText variant="bodyMd" weight="medium">
                {selectedUnit}
              </AppText>
            </Pressable>
          ) : (
            <View style={styles.unitRow}>
              <AppText
                variant="bodyMd"
                color="secondary"
                style={styles.unitLabel}
              >
                واحد ثبت‌شده
              </AppText>
              <AppText variant="bodyMd" weight="medium" align="left">
                {defaultUnitCode}
              </AppText>
            </View>
          )}
        </View>

        {supportsGoal && (
          <View style={styles.targetSection}>
            <AppText variant="bodyMd" weight="medium" style={styles.label}>
              مقدار هدف (اختیاری)
            </AppText>
            {valueType === "compound" ? (
              <View style={styles.compoundRow}>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.colors.background.surface,
                      color: theme.colors.text.primary,
                      borderColor: theme.colors.border.primary,
                      flex: 1,
                    },
                  ]}
                  placeholder="کمینه"
                  placeholderTextColor={theme.colors.text.tertiary}
                  value={targetMin}
                  onChangeText={setTargetMin}
                  keyboardType="numeric"
                />
                <View style={{ width: 12 }} />
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.colors.background.surface,
                      color: theme.colors.text.primary,
                      borderColor: theme.colors.border.primary,
                      flex: 1,
                    },
                  ]}
                  placeholder="بیشینه"
                  placeholderTextColor={theme.colors.text.tertiary}
                  value={targetMax}
                  onChangeText={setTargetMax}
                  keyboardType="numeric"
                />
              </View>
            ) : (
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.colors.background.surface,
                    color: theme.colors.text.primary,
                    borderColor: theme.colors.border.primary,
                  },
                ]}
                placeholder="مقدار هدف..."
                placeholderTextColor={theme.colors.text.tertiary}
                value={targetValue}
                onChangeText={setTargetValue}
                keyboardType="numeric"
              />
            )}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="ادامه"
          onPress={handleContinue}
          disabled={!isFormValid}
          fullWidth
        />
        <MedicationWizardProgress step={isCustom ? 2 : 1} total={3} />
      </View>

      <Dialog
        visible={unitDialogOpen}
        title="انتخاب واحد اندازه‌گیری"
        onClose={() => setUnitDialogOpen(false)}
      >
        <View style={styles.wheel}>
          {allowedUnitCodes.map((code: string) => (
            <Pressable
              key={code}
              accessibilityRole="radio"
              accessibilityLabel={code}
              accessibilityState={{ checked: code === selectedUnit }}
              onPress={() => {
                setSelectedUnit(code);
                setUnitDialogOpen(false);
              }}
              style={styles.unitOption}
            >
              <AppText
                variant="bodyMd"
                weight={code === selectedUnit ? "bold" : "regular"}
              >
                {code}
              </AppText>
              {code === selectedUnit ? (
                <AppIcon
                  name="Check"
                  size={theme.icons.md}
                  color={theme.colors.action.primary}
                />
              ) : null}
            </Pressable>
          ))}
        </View>
      </Dialog>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    scroll: {
      flex: 1,
    },
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.layout.footerClearance,
      gap: theme.spacing.lg,
    },
    titleSection: {
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.sm,
    },
    title: {
      textAlign: "right",
      color: theme.colors.text.primary,
    },
    fieldGroup: {
      gap: theme.spacing.xs,
    },
    label: {
      textAlign: "right",
      color: theme.colors.text.primary,
    },
    unitLabel: {
      textAlign: "right",
    },
    unitRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 52,
      paddingHorizontal: theme.spacing.md,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.secondary,
    },
    pickerButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 52,
      paddingHorizontal: theme.spacing.md,
      backgroundColor: theme.colors.background.surface,
      borderRadius: theme.radius.md,
      borderWidth: theme.borders.thin,
      borderColor: theme.colors.border.primary,
    },
    pickerButtonPressed: {
      opacity: theme.motion.pressed.opacity,
    },
    targetSection: {
      gap: theme.spacing.xs,
    },
    input: {
      minHeight: 52,
      borderRadius: theme.radius.md,
      borderWidth: theme.borders.thin,
      paddingHorizontal: theme.spacing.md,
      textAlign: "right",
      fontSize: theme.typography.body.md.fontSize,
    },
    compoundRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
    },
    footer: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: theme.borders.thin,
      borderTopColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      paddingBottom:
        Platform.OS === "ios" ? theme.spacing.md : theme.spacing.sm,
    },
    wheel: {
      paddingHorizontal: theme.spacing.lg,
      paddingBottom: theme.spacing.md,
      gap: theme.spacing.xs,
    },
    unitOption: {
      minHeight: theme.accessibility.touchTarget,
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.md,
      borderRadius: theme.radius.sm,
    },
  });
