/**
 * CompanionCalendarScreen — the supported patient's shared calendar
 * (occurrences the relationship may see + shared tasks), under the banner.
 */

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { Pressable, ScrollView, StyleSheet } from "react-native";
import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { haptics } from "@/src/lib/haptics";
import Toast from "react-native-toast-message";
import type { CompanionStackParamList } from "@/src/navigation/types";
import { useCareContextStore } from "@/src/features/connection/state/careContextStore";
import {
  CompanionContextBanner,
  PermissionDeniedState,
} from "@/src/features/connection/components/CareContextComponents";
import { CareCalendarPanel } from "@/src/features/connection/components/CareCalendarPanel";

type AppTheme = ReturnType<typeof useAppTheme>;

type Nav = NativeStackNavigationProp<CompanionStackParamList, "Companion.Calendar">;

export function CompanionCalendarScreen() {
  const navigation = useNavigation<Nav>();
  const theme = useAppTheme();
  const styles = makeStyles(theme);
  const context = useCareContextStore((s) => s.context);

  const handleExport = () => {
    haptics.selection();
    Toast.show({
      type: "info",
      text1: "گزارش پزشک",
      text2: "قابلیت دریافت گزارش استاندارد و خروجی PDF پزشک در گام بعدی فعال می‌شود.",
    });
  };

  return (
    <Screen>
      <MedicationSelectionHeader
        title="تقویم مشترک"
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
      <ScrollView contentContainerStyle={styles.content}>
        <CompanionContextBanner />
        {context.mode === "companion" ? (
          <CareCalendarPanel patientId={context.patientId} />
        ) : (
          <PermissionDeniedState />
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
