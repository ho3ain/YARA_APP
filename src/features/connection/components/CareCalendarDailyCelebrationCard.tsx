/**
 * CareCalendarDailyCelebrationCard — Celebratory banner when 100% of the day's tasks are completed.
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

interface CareCalendarDailyCelebrationCardProps {
  completedCount: number;
}

export function CareCalendarDailyCelebrationCard({
  completedCount,
}: CareCalendarDailyCelebrationCardProps) {
  const theme = useAppTheme();
  const styles = React.useMemo(() => makeStyles(theme), [theme]);

  if (completedCount === 0) return null;

  return (
    <View style={styles.celebrationCard}>
      <View style={styles.iconCircle}>
        <AppIcon name="CheckCircle2" size={24} color={theme.colors.status.success} />
      </View>
      <View style={styles.textCol}>
        <AppText variant="bodyMd" weight="bold" style={{ color: theme.colors.status.success }}>
          عالی بود! تمام برنامه‌های این روز انجام شد 🎉
        </AppText>
        <AppText variant="captionSm" color="secondary">
          شما و شبکه مراقبت شما تمامی وظایف و یادآورها را کامل کردید.
        </AppText>
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    celebrationCard: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing[12],
      backgroundColor: theme.colors.status.successSoft,
      borderWidth: 1.5,
      borderColor: "rgba(16, 185, 129, 0.3)",
      borderRadius: theme.radius.xl,
      padding: theme.spacing[12],
    },
    iconCircle: {
      width: 42,
      height: 42,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },
    textCol: {
      flex: 1,
      gap: 2,
    },
  });
}
