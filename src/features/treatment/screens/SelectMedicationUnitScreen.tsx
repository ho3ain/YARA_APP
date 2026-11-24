import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { Button } from "@/src/components/ui/Button";
import { useNavigation, useRoute } from "@react-navigation/native";
import type {
  NativeStackNavigationProp,
  NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation/routes";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { MedicationWizardProgress } from "@/src/features/reminder/components/medication/MedicationWizardProgress";
import { useMedicationWizardStore } from "@/src/features/reminder/state/medicationWizardStore";
import { MedicationSelectionHeader } from "../components/MedicationSelectionHeader";
import { MedicationUnitPickerSheet } from "../components/MedicationUnitPickerSheet";
import type { MedicationUnitOption } from "../constants/medicationUnits";

type SelectMedicationUnitRouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.SelectMedicationUnit
>["route"];

type SelectMedicationUnitNavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Treatment.SelectMedicationUnit
>;

function MotionGraphicPlaceholder() {
  const theme = useAppTheme();
  const styles = useMemo(() => createMotionStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.circleOuter}>
        <View style={styles.circleMiddle}>
          <View style={styles.circleInner}>
            <AppIcon
              name="Pill"
              size={theme.icons.xxl}
              color={theme.colors.action.primary}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

export function SelectMedicationUnitScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const navigation = useNavigation<SelectMedicationUnitNavigationProp>();
  const route = useRoute<SelectMedicationUnitRouteProp>();

  const { medicationName } = route.params;

  const { setMedication, draft } = useMedicationWizardStore();

  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<MedicationUnitOption | null>(
    null,
  );

  const handleOpenPicker = () => {
    setIsPickerVisible(true);
  };

  const handleClosePicker = () => {
    setIsPickerVisible(false);
  };

  const handleConfirmUnit = (unit: MedicationUnitOption) => {
    setSelectedUnit(unit);
    setIsPickerVisible(false);
  };

  const handleNext = () => {
    if (!selectedUnit) {
      return;
    }

    setMedication({
      ...draft.medication,
      medicationName:
        medicationName || draft.medication?.medicationName || "",
      dosageForm: selectedUnit.value,
      unitLabel: selectedUnit.label,
      isCustom: true,
    });

    navigation.navigate(Routes.Reminder.Frequency);
  };

  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <MedicationSelectionHeader
        title="فرم دارو"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <MotionGraphicPlaceholder />

        <View style={styles.titleBlock}>
          {medicationName ? (
            <AppText
              variant="captionMd"
              weight="medium"
              numberOfLines={1}
              style={styles.medicationName}
            >
              {medicationName}
            </AppText>
          ) : null}

          <AppText
            variant="headingMd"
            weight="bold"
            numberOfLines={1}
            style={styles.title}
          >
            فرم این دارو چیست؟
          </AppText>
        </View>

        <Pressable
          onPress={handleOpenPicker}
          accessibilityRole="button"
          accessibilityLabel={`واحد مصرف دارو: ${selectedUnit?.label ?? "انتخاب کنید"}`}
          style={({ pressed }) => [
            styles.unitField,
            pressed && styles.unitFieldPressed,
          ]}
        >
          <View style={styles.unitFieldContent}>
            <View style={styles.leftContent}>
              <AppIcon
                name="ChevronDown"
                size={theme.icons.md}
                color={theme.colors.text.tertiary}
              />

              <AppText
                variant="bodyMd"
                weight={selectedUnit ? "medium" : "regular"}
                style={[
                  styles.selectedUnitText,
                  !selectedUnit && styles.placeholderText,
                ]}
              >
                {selectedUnit?.label ?? "انتخاب کنید"}
              </AppText>
            </View>

            <AppText
              variant="labelLg"
              weight="medium"
              style={styles.fieldLabel}
            >
              واحد
            </AppText>
          </View>
        </Pressable>

        <AppText variant="captionMd" color="secondary" style={styles.tipText}>
          نکته: در صورت نیاز می‌توانید داروی خود را از بانک دارویی یارا جست‌وجو و انتخاب کنید تا اطلاعات بالینی آن کامل‌تر باشد.
        </AppText>
      </ScrollView>

      <View style={styles.footer}>
        <Button
          title="ادامه"
          onPress={handleNext}
          disabled={!selectedUnit}
          fullWidth
        />
        <MedicationWizardProgress step={2} total={7} />
      </View>

      <MedicationUnitPickerSheet
        visible={isPickerVisible}
        selectedValue={selectedUnit?.value}
        onClose={handleClosePicker}
        onConfirm={handleConfirmUnit}
      />
    </Screen>
  );
}

export default SelectMedicationUnitScreen;

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    scroll: {
      flex: 1,
    },

    content: {
      paddingHorizontal: theme.layout.screen.horizontalPadding,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.layout.footerClearance,
    },

    titleBlock: {
      alignItems: "center",
      marginBottom: theme.spacing.xl,
      gap: theme.spacing.xs,
    },

    medicationName: {
      color: theme.colors.text.tertiary,
      textAlign: "center",
    },

    title: {
      color: theme.colors.text.primary,
      textAlign: "center",
    },

    unitField: {
      minHeight: 56,
      borderRadius: theme.radius.lg,
      borderWidth: 1,
      borderColor: theme.colors.border.primary,
      backgroundColor: theme.colors.background.surface,
      paddingHorizontal: theme.spacing.lg,
      justifyContent: "center",
      ...theme.shadows.xs,
    },

    unitFieldPressed: {
      opacity: theme.motion.pressed.opacity,
    },

    unitFieldContent: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: theme.spacing.md,
    },

    leftContent: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
      flexShrink: 1,
    },

    fieldLabel: {
      color: theme.colors.text.secondary,
      textAlign: "right",
    },

    selectedUnitText: {
      color: theme.colors.text.primary,
      textAlign: "left",
    },

    placeholderText: {
      color: theme.colors.text.tertiary,
    },

    tipText: {
      textAlign: "right",
      marginTop: theme.spacing.md,
      lineHeight: theme.typography.caption.md.lineHeight,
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
  });

const createMotionStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      justifyContent: "center",
      marginTop: theme.spacing.md,
      marginBottom: theme.spacing.xl,
    },

    circleOuter: {
      width: 140,
      height: 140,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },

    circleMiddle: {
      width: 104,
      height: 104,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },

    circleInner: {
      width: 68,
      height: 68,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.primary,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
  });
