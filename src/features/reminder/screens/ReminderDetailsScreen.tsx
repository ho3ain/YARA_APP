import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import { Routes } from "@/src/navigation";
import { TreatmentStackParamList } from "@/src/navigation/types";
import { AppTheme } from "@/src/theme/types";
import { useAppTheme } from "@/src/theme/useAppTheme";

import { PatternFormRenderer } from "../forms/PatternFormRenderer";
import { ReminderScreenLayout } from "../forms/ui/layout/ReminderScreenLayout";
import { useReminderDraftStore } from "../state/reminderDraftStore";

type NavigationProp = NativeStackNavigationProp<
  TreatmentStackParamList,
  typeof Routes.Reminder.Details
>;

export function ReminderDetailsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const { draft } = useReminderDraftStore();

  const handleSubmit = () => {
    // رفتن به صفحه تایید نهایی و مرور یادآور
    navigation.navigate(Routes.Reminder.Review);
  };

  return (
    <ReminderScreenLayout
      onBack={() => navigation.goBack()}
      onSubmit={handleSubmit}
      submitLabel="ادامه"
    >
      <View style={styles.container}>
        {/* رندر هوشمند فرم‌ها بر اساس الگو با ارتباط مستقیم به استور پیش‌نویس */}
        <PatternFormRenderer pattern={draft.pattern} />
      </View>
    </ReminderScreenLayout>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      gap: theme.spacing.md,
    },
  });
