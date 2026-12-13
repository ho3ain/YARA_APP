/**
 * CareCalendarDailyCompletionBanner — Calm, healthcare-appropriate notice when
 * all daily care programs are completed.
 *
 * (No party poppers, coins, badges, or gamification theatrics).
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

interface CareCalendarDailyCompletionBannerProps {
  completedCount: number;
}

export function CareCalendarDailyCompletionBanner({
  completedCount,
}: CareCalendarDailyCompletionBannerProps) {
  const theme = useAppTheme();
  const styles = React.useMemo(() => makeStyles(theme), [theme]);

  if (completedCount === 0) return null;

  return (
    <View style={styles.banner}>
      <View style={styles.iconCircle}>
        <AppIcon name="CheckCircle2" size={20} color={theme.colors.status.success} />
      </View>
      <View style={styles.textCol}>
        <AppText variant="bodyMd" weight="bold" style={{ color: theme.colors.status.successText }}>
          برنامه‌های این روز تکمیل شده‌اند.
        </AppText>
        <AppText variant="captionSm" color="secondary">
          تمام وظایف و یادآورهای زمان‌بندی‌شده این تاریخ با موفقیت ثبت شدند.
        </AppText>
      </View>
    </View>
  );
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    banner: {
      direction: "rtl",
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.md,
      backgroundColor: theme.colors.status.successSoft,
      borderWidth: 1,
      borderColor: "rgba(16, 185, 129, 0.2)",
      borderRadius: theme.radius.xl,
      padding: theme.spacing.md,
      marginBottom: theme.spacing.xs,
    },
    iconCircle: {
      width: 36,
      height: 36,
      borderRadius: theme.radius.full,
      backgroundColor: theme.colors.background.surface,
      alignItems: "center",
      justifyContent: "center",
      ...theme.shadows.sm,
    },
    textCol: {
      flex: 1,
      gap: theme.spacing[2],
    },
  });
}
