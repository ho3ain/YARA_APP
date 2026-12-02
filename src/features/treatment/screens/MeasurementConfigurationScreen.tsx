import React, { useEffect, useMemo, useRef, useState, useLayoutEffect } from "react";
import {
  Animated,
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
import { MedicationWizardProgress } from "@/src/features/reminder/components/medication/MedicationWizardProgress";
import { useReminderDraftStore } from "@/src/features/reminder/state/reminderDraftStore";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { MedicationSelectionHeader } from "../components/MedicationSelectionHeader";
import {
  COMPREHENSIVE_MEASUREMENT_UNITS,
  MeasurementUnitPickerSheet,
} from "../components/MeasurementUnitPickerSheet";
import { useCustomMeasurementStore } from "../state/customMeasurementStore";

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
    allowedUnitCodes = COMPREHENSIVE_MEASUREMENT_UNITS.map((u) => u.code),
    isCustom = true,
    recipientId,
    recipientName,
  } = route.params ?? {};

  const [customName, setCustomName] = useState(
    isCustom ? displayName || "" : displayName,
  );

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);
  const [selectedUnit, setSelectedUnit] = useState(defaultUnitCode || "%");
  const [unitSheetOpen, setUnitSheetOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const inputRef = useRef<TextInput>(null);

  // Floating label animation: 0 = placeholder resting in center, 1 = floating above
  const animatedIsFocused = useRef(
    new Animated.Value(customName ? 1 : 0),
  ).current;

  useEffect(() => {
    Animated.timing(animatedIsFocused, {
      toValue: isFocused || customName.length > 0 ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [isFocused, customName, animatedIsFocused]);

  const effectiveName = isCustom ? customName.trim() : displayName.trim();
  const isFormValid = effectiveName.length > 0;

  const { setMeasurementDetails, setRecipient, startDraft } =
    useReminderDraftStore();

  const handleContinue = async () => {
    if (!isFormValid) return;

    const details: any = {
      definitionId: isCustom ? undefined : definitionId,
      displayName: effectiveName,
      valueType,
      unitCode: selectedUnit,
      allowedUnitCodes: COMPREHENSIVE_MEASUREMENT_UNITS.map((u) => u.code),
      isCustom: Boolean(isCustom),
    };

    if (isCustom) {
      await useCustomMeasurementStore.getState().addCustomMeasurement({
        displayName: effectiveName,
        unitCode: selectedUnit,
        allowedUnitCodes: COMPREHENSIVE_MEASUREMENT_UNITS.map((u) => u.code),
        valueType,
      });
    }

    startDraft("measurement");
    setMeasurementDetails(details);
    if (recipientId) {
      setRecipient({
        id: recipientId,
        name: recipientName || "حساب کاربری",
      });
    }

    // Direct transition to Schedule / Pattern screen
    navigation.navigate(Routes.Reminder.Pattern, {
      targetType: "measurement",
      measurementDetails: details,
      recipientId,
      recipientName,
    });
  };

  const labelStyle = {
    position: "absolute" as const,
    right: theme.spacing.md,
    top: animatedIsFocused.interpolate({
      inputRange: [0, 1],
      outputRange: [18, 6],
    }),
    fontSize: animatedIsFocused.interpolate({
      inputRange: [0, 1],
      outputRange: [16, 12],
    }),
    color: animatedIsFocused.interpolate({
      inputRange: [0, 1],
      outputRange: [theme.colors.text.tertiary, theme.colors.action.primary],
    }),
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
        {/* Animated Floating Label Input Container matching YARA Design System */}
        <Pressable
          style={[
            styles.floatingInputContainer,
            isFocused && styles.floatingInputContainerFocused,
          ]}
          onPress={() => inputRef.current?.focus()}
        >
          <Animated.Text style={labelStyle} pointerEvents="none">
            نام شاخص
          </Animated.Text>
          <TextInput
            ref={inputRef}
            style={[styles.floatingTextInput, { color: theme.colors.text.primary }]}
            value={customName}
            onChangeText={setCustomName}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            returnKeyType="done"
            autoFocus={isCustom && !customName}
            accessibilityLabel="نام شاخص"
          />
        </Pressable>

        {/* Unit Selection Row - Clean, No Border/Background, Prominently displaying Selected Unit */}
        <View style={styles.unitSelectorContainer}>
          <Pressable
            onPress={() => setUnitSheetOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`انتخاب واحد اندازه‌گیری، مقدار فعلی ${selectedUnit}`}
            style={({ pressed }) => [
              styles.unitSelectorRow,
              pressed && styles.pressed,
            ]}
          >
            {/* Right side in RTL: Label */}
            <AppText variant="bodyLg" weight="medium" style={styles.unitLabel}>
              واحد اندازه‌گیری
            </AppText>

            {/* Left side in RTL: Prominent Selected Unit + Chevron */}
            <View style={styles.unitValueGroup}>
              <AppText variant="headingSm" weight="bold" color="primary" style={styles.unitValueText}>
                {selectedUnit}
              </AppText>
              <AppIcon
                name="ChevronDown"
                size={theme.icons.md}
                color={theme.colors.action.primary}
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
          step={2}
          total={3}
          label="پیشرفت ثبت اندازه‌گیری"
        />
      </View>

      {/* Yara Design System Sheet for Unit Selection */}
      <MeasurementUnitPickerSheet
        visible={unitSheetOpen}
        selectedValue={selectedUnit}
        allowedUnits={allowedUnitCodes}
        onClose={() => setUnitSheetOpen(false)}
        onConfirm={(unit) => setSelectedUnit(unit)}
      />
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
      gap: theme.spacing.md,
    },
    floatingInputContainer: {
      minHeight: 58,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: theme.spacing.md,
      paddingTop: 16,
      paddingBottom: 4,
      justifyContent: "center",
      position: "relative",
    },
    floatingInputContainerFocused: {
      borderColor: theme.colors.action.primary,
    },
    floatingTextInput: {
      fontSize: 16,
      textAlign: "right",
      paddingVertical: 2,
    },
    unitSelectorContainer: {
      marginTop: theme.spacing.xs,
    },
    unitSelectorRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 52,
      backgroundColor: "transparent",
      paddingHorizontal: theme.spacing.xs,
      paddingVertical: theme.spacing.sm,
    },
    unitLabel: {
      color: theme.colors.text.primary,
    },
    unitValueGroup: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
    },
    unitValueText: {
      fontSize: 18,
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
  });
}
