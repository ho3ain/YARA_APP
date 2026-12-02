import { MedicationWizardProgress } from "@/src/features/reminder/components/medication/MedicationWizardProgress";
import { Screen } from "@/src/components/layout/Screen";
import { AnimatedSelectionCard } from "@/src/components/motion/AnimatedSelectionCard";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Routes } from "@/src/navigation";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import type { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useLayoutEffect } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";
import type { WizardFrequencyMode } from "../../types/medicationWizard.types";

type NavigationProp = NativeStackNavigationProp<TreatmentStackParamList, typeof Routes.Reminder.Frequency>;
const OPTIONS: { mode: WizardFrequencyMode; title: string }[] = [
  { mode: "onceDaily", title: "روزی یک بار" },
  { mode: "twiceDaily", title: "روزی دو بار" },
  { mode: "asNeeded", title: "در صورت نیاز" },
  { mode: "advanced", title: "نیاز به برنامه بیشتر" },
];

export function MedicationWizardFrequencyScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { draft, setFrequencyMode, goToStep } = useMedicationWizardStore();

  useLayoutEffect(() => {
    const parent = navigation.getParent?.();
    parent?.setOptions?.({ tabBarStyle: { display: "none" } });
    return () => {
      parent?.setOptions?.({ tabBarStyle: undefined });
    };
  }, [navigation]);
  const handleContinue = () => {
    if (!draft.frequencyMode) return;
    if (draft.frequencyMode === "asNeeded") {
      goToStep(5);
      navigation.navigate(Routes.Reminder.Inventory);
    } else if (draft.frequencyMode === "advanced") {
      goToStep(3);
      navigation.navigate(Routes.Reminder.Advanced);
    } else {
      goToStep(4);
      navigation.navigate(Routes.Reminder.MedicationDetails);
    }
  };
  return (
    <Screen contentPadding={0} edges={["top", "bottom", "left", "right"]}>
      <MedicationSelectionHeader title="الگوی تکرار" onBack={() => navigation.goBack()} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.titleSection}>
          {draft.medication?.medicationName ? (
            <AppText
              variant="captionMd"
              weight="medium"
              numberOfLines={1}
              style={styles.medicationName}
            >
              {draft.medication.medicationName}
            </AppText>
          ) : null}
          <AppText
            variant="headingSm"
            weight="bold"
            numberOfLines={1}
            style={styles.title}
          >
            این دارو را هر چند وقت یک‌بار مصرف می‌کنید؟
          </AppText>
        </View>
        <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel="گزینه‌های الگوی تکرار">
          {OPTIONS.map((option) => (
            <AnimatedSelectionCard
              key={option.mode}
              title={option.title}
              selected={draft.frequencyMode === option.mode}
              onPress={() => {
                if (draft.frequencyMode !== option.mode) setFrequencyMode(option.mode);
              }}
            />
          ))}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button
          title="ادامه"
          onPress={handleContinue}
          disabled={!draft.frequencyMode}
          fullWidth
        />
        <MedicationWizardProgress step={draft.medication?.isCustom ? 3 : 2} />
      </View>
    </Screen>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    scroll: { flex: 1 },
    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.layout.footerClearance,
    },
    titleSection: {
      marginTop: theme.spacing.lg,
      marginBottom: theme.spacing.xl,
      gap: theme.spacing.xs,
    },
    medicationName: {
      color: theme.colors.text.tertiary,
      textAlign: "right",
    },
    title: {
      color: theme.colors.text.primary,
      textAlign: "right",
    },
    list: {
      gap: theme.spacing.md,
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
      paddingBottom: Platform.OS === "ios" ? theme.spacing.md : theme.spacing.sm,
    },
  });
}
