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
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
} from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation";
import { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { ReminderFrequencyOptionCard } from "../components/ReminderFrequencyOptionCard";
import {
  REMINDER_FREQUENCY_OPTIONS,
  ReminderFrequencyValue,
} from "../constants/reminderFrequencyOptions";

type MedicationReminderFrequencyRouteProp = NativeStackScreenProps<
  TreatmentStackParamList,
  typeof Routes.Treatment.MedicationReminderFrequency
>["route"];

type MedicationReminderFrequencyNavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  "MedicationReminderFrequency"
>;

function MotionGraphicPlaceholder() {
  const theme = useAppTheme();
  const styles = useMemo(() => createMotionStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <View style={styles.circleOuter}>
        <View style={styles.circleMiddle}>
          <View style={styles.circleInner} />
        </View>
      </View>
    </View>
  );
}

export function MedicationReminderFrequencyScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const navigation = useNavigation<MedicationReminderFrequencyNavigationProp>();
  const route = useRoute<MedicationReminderFrequencyRouteProp>();

  const {
    medicationId,
    medicationName,
    medicationType,
    isCustom,
    medicationUnit,
    medicationUnitLabel,
    recipientId,
    recipientName,
  } = route.params;

  const [selectedFrequency, setSelectedFrequency] =
    useState<ReminderFrequencyValue | null>(null);

  const handleNext = () => {
    if (!selectedFrequency) {
      return;
    }

    const baseParams = {
      medicationId,
      medicationName,
      medicationType,
      isCustom,
      medicationUnit,
      medicationUnitLabel,
      recipientId,
      recipientName,
    };

    if (selectedFrequency === "on_demand") {
      navigation.navigate(Routes.Treatment.MedicationReminderReview, {
        ...baseParams,
        reminderFrequency: selectedFrequency,
      });
      return;
    }

    if (
      selectedFrequency === "once_daily" ||
      selectedFrequency === "twice_daily"
    ) {
      navigation.navigate(Routes.Treatment.MedicationReminderDetails, {
        ...baseParams,
        reminderFrequency: selectedFrequency,
      });
      return;
    }

    if (selectedFrequency === "more_options") {
      navigation.navigate(Routes.Treatment.MedicationReminderAdvancedOptions, {
        ...baseParams,
        reminderFrequency: selectedFrequency,
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar
        backgroundColor={theme.colors.background.primary}
        barStyle={theme.isDark ? "light-content" : "dark-content"}
      />

      <View style={styles.topHeader}>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.backButtonPressed,
          ]}
        >
          <Ionicons
            name="chevron-back"
            size={theme.icons.lg}
            color={theme.colors.text.primary}
          />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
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
            این دارو را هر چند وقت یک‌بار مصرف می‌کنید؟
          </AppText>
        </View>

        <View style={styles.optionsContainer}>
          {REMINDER_FREQUENCY_OPTIONS.map((option) => (
            <ReminderFrequencyOptionCard
              key={option.value}
              label={option.label}
              selected={selectedFrequency === option.value}
              onPress={() => setSelectedFrequency(option.value)}
            />
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={handleNext}
          disabled={!selectedFrequency}
          style={({ pressed }) => [
            styles.continueButton,
            pressed && selectedFrequency && styles.continueButtonPressed,
            !selectedFrequency && styles.continueButtonDisabled,
          ]}
        >
          <AppText
            variant="bodyMd"
            weight="bold"
            style={styles.continueButtonText}
          >
            ادامه
          </AppText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

export default MedicationReminderFrequencyScreen;

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
      paddingTop:
        Platform.OS === "android" ? (StatusBar.currentHeight ?? 0) : 0,
    },

    topHeader: {
      height: 20,
      justifyContent: "flex-end",
      alignItems: "flex-start",
      paddingHorizontal: theme.spacing.md,
    },

    backButton: {
      width: 44,
      height: 44,
      borderRadius: theme.radius.full,
      alignItems: "center",
      justifyContent: "center",
    },

    backButtonPressed: {
      opacity: 0.7,
    },

    scrollView: {
      flex: 1,
    },

    content: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xs,
      paddingBottom: 132,
    },

    titleBlock: {
      alignItems: "center",
      marginBottom: theme.spacing.lg,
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

    optionsContainer: {
      gap: theme.spacing.sm,
    },

    footer: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.colors.background.primary,
      borderTopWidth: 1,
      borderTopColor: theme.colors.border.secondary,
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.md,
      paddingBottom:
        Platform.OS === "ios" ? theme.spacing.xl : theme.spacing.lg,
    },

    continueButton: {
      height: 56,
      borderRadius: theme.radius.lg,
      backgroundColor: theme.colors.action.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    continueButtonPressed: {
      backgroundColor: theme.colors.action.primaryPressed,
    },

    continueButtonDisabled: {
      opacity: 0.5,
    },

    continueButtonText: {
      color: theme.colors.text.inverse,
    },
  });

const createMotionStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      alignItems: "center",
      justifyContent: "center",
      marginTop: theme.spacing.sm,
      marginBottom: theme.spacing.lg,
    },

    circleOuter: {
      width: 132,
      height: 132,
      borderRadius: 66,
      backgroundColor: theme.colors.action.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },

    circleMiddle: {
      width: 96,
      height: 96,
      borderRadius: 48,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },

    circleInner: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: theme.colors.action.primary,
      opacity: 0.12,
    },
  });
