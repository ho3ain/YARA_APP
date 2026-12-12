/**
 * CareCalendarScreen — the patient's shared care calendar (shared panel):
 * the patient's own reminders plus the shared tasks companions see.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { Pressable, ScrollView, StyleSheet } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAccountStore } from "@/src/app/state/accountStore";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { haptics } from "@/src/lib/haptics";
import Toast from "react-native-toast-message";
import type { CareNetworkStackParamList } from "@/src/navigation/types";
import { CareCalendarPanel } from "../components/CareCalendarPanel";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CareNetworkStackParamList, "CareNetwork.Calendar">;

export function CareCalendarScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const patientId = useAccountStore((s) => s.selfPatient?.patient_id);

  const handleExport = () => {
    haptics.selection();
    Toast.show({
      type: "info",
      text1: "گزارش پزشک",
      text2: "قابلیت دریافت گزارش استاندارد و خروجی PDF پزشک در گام بعدی فعال می‌شود.",
    });
  };

  return (
    <Screen contentPadding={0}>
      <MedicationSelectionHeader
        title="تقویم مشترک مراقبت"
        onBack={() => navigation.goBack()}
        rightAction={
          <Pressable
            onPress={handleExport}
            accessibilityRole="button"
            accessibilityLabel="دریافت گزارش خروجی"
            style={({ pressed }) => [
              styles.headerIconButton,
              pressed && { opacity: theme.motion.pressed.opacity },
            ]}
          >
            <AppIcon name="FileSpreadsheet" size={22} color={theme.colors.text.primary} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {patientId ? (
          <CareCalendarPanel patientId={patientId} />
        ) : (
          <EmptyState title="پروفایل بیمار یافت نشد" message="ابتدا پروفایل سلامت خود را کامل کنید." />
        )}
      </ScrollView>
    </Screen>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    content: { padding: theme.spacing[16] },
    headerIconButton: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
