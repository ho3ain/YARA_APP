import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import {
    NativeStackNavigationProp,
    NativeStackScreenProps,
} from "@react-navigation/native-stack";
import React, { useMemo, useState } from "react";
import {
    Platform,
    Pressable,
    SafeAreaView,
    StatusBar,
    StyleSheet,
    View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation/routes";
import { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { MedicationUnitPickerSheet } from "../components/MedicationUnitPickerSheet";
import { MedicationUnitOption } from "../constants/medicationUnits";

type SelectMedicationUnitRouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  "SelectMedicationUnit"
>["route"];

type SelectMedicationUnitNavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  "SelectMedicationUnit"
>;

function MotionGraphicPlaceholder() {
  const theme = useAppTheme();
  const styles = useMemo(() => createMotionStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.circleOuter}>
        <View style={styles.circleMiddle}>
          <View style={styles.circleInner}>
            <Ionicons
              name="medkit-outline"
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

  const { medicationName, medicationId, medicationType, isCustom } =
    route.params;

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

    navigation.navigate(Routes.Treatment.MedicationRecipient, {
      medicationId,
      medicationName,
      medicationType,
      isCustom,
      medicationUnit: selectedUnit.value,
      medicationUnitLabel: selectedUnit.label,
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={theme.colors.background.primary}
        barStyle={theme.isDark ? "light-content" : "dark-content"}
      />

      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={theme.accessibility.hitSlop}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name="chevron-back"
            size={theme.icons.lg}
            color={theme.colors.text.primary}
          />
        </Pressable>
      </View>

      <View style={styles.content}>
        <MotionGraphicPlaceholder />

        <View style={styles.titleBlock}>
          <AppText
            variant="captionMd"
            weight="medium"
            style={styles.medicationName}
          >
            {medicationName}
          </AppText>

          <AppText variant="titleMd" weight="bold" style={styles.title}>
            فرم این دارو چیست؟
          </AppText>
        </View>

        <Pressable
          onPress={handleOpenPicker}
          style={({ pressed }) => [
            styles.unitField,
            pressed && styles.unitFieldPressed,
          ]}
        >
          <View style={styles.unitFieldContent}>
            <View style={styles.leftContent}>
              <Ionicons
                name="chevron-down"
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

        <AppText variant="captionMd" weight="medium" style={styles.tipText}>
          نکته: اگر می‌خواهید به امکانات بیشتری از RAHA دسترسی داشته باشید،
          برگردید و داروی خود را از دیتابیس ما انتخاب کنید.
        </AppText>
      </View>

      <View style={styles.footer}>
        <Pressable
          onPress={handleNext}
          disabled={!selectedUnit}
          style={({ pressed }) => [
            styles.nextButton,
            pressed && styles.nextButtonPressed,
            !selectedUnit && styles.nextButtonDisabled,
          ]}
        >
          <AppText variant="bodyMd" weight="bold" style={styles.nextButtonText}>
            ادامه
          </AppText>
        </Pressable>
      </View>

      <MedicationUnitPickerSheet
        visible={isPickerVisible}
        selectedValue={selectedUnit?.value}
        onClose={handleClosePicker}
        onConfirm={handleConfirmUnit}
      />
    </SafeAreaView>
  );
}

export default SelectMedicationUnitScreen;

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
      paddingTop:
        Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0,
    },

    header: {
      height: theme.layout.header.height,
      justifyContent: "center",
      alignItems: "flex-start",
      paddingHorizontal: theme.layout.screen.horizontalPadding,
    },

    backButton: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
    },

    content: {
      flex: 1,
      paddingHorizontal: theme.layout.screen.horizontalPadding,
      paddingTop: theme.spacing.lg,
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
      color: theme.colors.status.error,
      textAlign: "right",
      marginTop: theme.spacing.md,
      lineHeight: theme.typography.caption.md.lineHeight,
    },

    footer: {
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      paddingHorizontal: theme.layout.screen.horizontalPadding,
      paddingTop: theme.spacing.md,
      paddingBottom:
        Platform.OS === "ios" ? theme.spacing.xl : theme.spacing.lg,
    },

    nextButton: {
      height: 56,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    nextButtonPressed: {
      backgroundColor: theme.colors.action.primaryPressed,
    },

    nextButtonDisabled: {
      backgroundColor: theme.colors.action.disabled,
    },

    nextButtonText: {
      color: theme.colors.text.inverse,
    },

    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
  });

const createMotionStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      justifyContent: "center",
      marginTop: theme.spacing.xl,
      marginBottom: theme.spacing.xxl,
    },

    circleOuter: {
      width: 180,
      height: 180,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },

    circleMiddle: {
      width: 132,
      height: 132,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },

    circleInner: {
      width: 88,
      height: 88,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.primary,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
    },
  });
