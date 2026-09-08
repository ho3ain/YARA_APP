import { useNavigation, useRoute, RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo, useEffect } from "react";
import { StyleSheet, View } from "react-native";

import { AppText } from "@/src/components/ui/AppText";
import { Routes } from "@/src/navigation";
import { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { ReminderPatternCard } from "../forms/ui/cards/ReminderPatternCard";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import { useReminderDraftStore } from "../state/reminderDraftStore";
import { ReminderPatternType } from "../types/reminderDraft.types";

type NavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.Pattern
>;

type PatternRouteProp = RouteProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.Pattern
>;

export function ReminderPatternScreen() {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<PatternRouteProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { startDraft, setPattern, setMedicationDetails, setMeasurementDetails, setActivityDetails, setSymptomDetails, setRecipient } = useReminderDraftStore();

  useEffect(() => {
    if (route.params?.targetType) {
      startDraft(route.params.targetType);
    }
    
    if (route.params?.recipientId) {
      setRecipient({
        id: route.params.recipientId,
        name: route.params.recipientName || "نامشخص",
      });
    }

    if (route.params?.targetType === "medication" && route.params?.medicationName) {
      setMedicationDetails({
        medicationId: route.params.medicationId,
        medicationName: route.params.medicationName,
        isCustom: route.params.isCustom,
        conditionState: route.params.conditionState,
        conditionId: route.params.conditionId,
        conditionCustom: route.params.conditionCustom,
      });
    } else if (route.params?.targetType === "measurement" && route.params?.measurementDetails) {
      setMeasurementDetails(route.params.measurementDetails);
    } else if (route.params?.targetType === "activity" && route.params?.activityDetails) {
      setActivityDetails(route.params.activityDetails);
    } else if (route.params?.targetType === "mood" && route.params?.symptomDetails) {
      setSymptomDetails(route.params.symptomDetails);
    }
  }, [route.params]);

  const handleSelect = (pattern: ReminderPatternType) => {
    setPattern(pattern);
    navigation.navigate(Routes.Reminder.Details);
  };

  return (
    <ReminderScreenLayout onBack={() => navigation.goBack()}>
      <View style={styles.header}>
        <AppText variant="headingMd" weight="bold">
          الگوی یادآوری
        </AppText>
        <AppText variant="bodyMd" color="secondary">
          مشخص کنید این مورد چگونه یادآوری شود
        </AppText>
      </View>

      <View style={styles.list}>
        <ReminderPatternCard
          title="روزی یکبار"
          onPress={() => handleSelect("onceDaily")}
        />
        <ReminderPatternCard
          title="روزی دوبار"
          onPress={() => handleSelect("twiceDaily")}
        />
        <ReminderPatternCard
          title="فاصله زمانی"
          onPress={() => handleSelect("interval")}
        />
        <ReminderPatternCard
          title="روزهای هفته"
          onPress={() => handleSelect("weekly")}
        />
        <ReminderPatternCard
          title="چرخه‌ای"
          onPress={() => handleSelect("cyclic")}
        />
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
  });
