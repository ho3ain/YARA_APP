import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation";
import type { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { ReminderScreenLayout } from "../../forms/ui/layout/ReminderScreenLayout";
import { useMedicationWizardStore } from "../../state/medicationWizardStore";
import type { WizardFrequencyMode } from "../../types/medicationWizard.types";

type NavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.Frequency
>;

interface Option {
  mode: WizardFrequencyMode;
  title: string;
  subtitle: string;
}

/**
 * Step 2 — exactly four repetition options (task spec):
 * روزی یک بار / روزی دو بار / در صورت نیاز (PRN) / نیاز به برنامه بیشتر
 */
const OPTIONS: Option[] = [
  {
    mode: "onceDaily",
    title: "روزی یک بار",
    subtitle: "یک دوز در هر روز، در ساعت مشخص",
  },
  {
    mode: "twiceDaily",
    title: "روزی دو بار",
    subtitle: "دو دوز در روز (مثلاً صبح و شب)",
  },
  {
    mode: "asNeeded",
    title: "در صورت نیاز",
    subtitle: "بدون زمان‌بندی — فقط در صورت نیاز مصرف می‌شود",
  },
  {
    mode: "advanced",
    title: "نیاز به برنامه بیشتر",
    subtitle: "فاصله‌ای، چندین بار در روز، روزهای هفته یا چرخه‌ای",
  },
];

export function MedicationWizardFrequencyScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { draft, setFrequencyMode, goToStep } = useMedicationWizardStore();

  const handleSelect = (mode: WizardFrequencyMode) => {
    setFrequencyMode(mode);
    if (mode === "advanced") {
      // step 3 — the advanced schedule screen
      goToStep(3);
      navigation.navigate(Routes.Reminder.Advanced);
    } else {
      // onceDaily / twiceDaily / asNeeded skip the advanced step (step 4)
      goToStep(4);
      navigation.navigate(Routes.Reminder.MedicationDetails);
    }
  };

  return (
    <ReminderScreenLayout onBack={() => navigation.goBack()}>
      <View style={styles.header}>
        <AppText variant="headingMd">
          الگوی تکرار
        </AppText>
        <AppText variant="bodyMd" color="secondary">
          {draft.medication?.medicationName
            ? `برای «${draft.medication.medicationName}»`
            : ""}
          {" "}
          چه زمانی تکرار شود؟
        </AppText>
      </View>

      <View style={styles.list} accessibilityLabel="گزینه‌های الگوی تکرار">
        {OPTIONS.map((option) => (
          <Pressable
            key={option.mode}
            accessibilityRole="button"
            accessibilityState={{
              selected: draft.frequencyMode === option.mode,
            }}
            onPress={() => handleSelect(option.mode)}
            style={({ pressed }) => [
              styles.card,
              draft.frequencyMode === option.mode && styles.cardSelected,
              pressed && { opacity: theme.motion.pressed.opacity },
            ]}
          >
            <AppText variant="bodyLg" style={styles.cardTitle}>
              {option.title}
            </AppText>
            <AppText variant="bodySm" color="secondary">
              {option.subtitle}
            </AppText>
          </Pressable>
        ))}
      </View>
    </ReminderScreenLayout>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      gap: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    list: {
      gap: theme.spacing.sm,
    },
    card: {
      backgroundColor: theme.colors.background.secondary,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      gap: theme.spacing.xs,
      borderWidth: 1.5,
      borderColor: theme.colors.border.primary,
    },
    cardSelected: {
      borderColor: theme.colors.action.primary,
      backgroundColor: theme.colors.action.primarySoft,
    },
    cardTitle: {
      color: theme.colors.text.primary,
    },
  });
