import type { AppTheme } from "@/src/theme/types";
import { LoadingState } from "@/src/components/feedback/LoadingState";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import React from "react";
import { View, StyleSheet, FlatList, Pressable } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AppText } from "@/src/components/ui/AppText";
import { useAppTheme } from "@/src/theme/useAppTheme";
import { useReminderPerformance } from "../hooks/useReminders";
import { toJalaali } from "@/src/shared/calendar/jalaliDate";
import { toPersianDigits } from "@/src/lib/settings/format";

export function CalendarPerformanceScreen() {
  const theme = useAppTheme();
  const styles = createStyles(theme);
  const navigation = useNavigation();
  
  const from = new Date();
  from.setDate(from.getDate() - 30);
  const to = new Date();

  const { data: performanceData, isLoading } = useReminderPerformance(
    undefined, 
    from.toISOString().split('T')[0], 
    to.toISOString().split('T')[0]
  );

  const renderItem = ({ item }: { item: any }) => {
    const d = new Date(item.date);
    const jalali = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const dateLabel = `${jalali.jy}/${jalali.jm}/${jalali.jd}`;

    return (
      <View style={[styles.card, { backgroundColor: theme.colors.background.secondary }]}>
        <AppText variant="bodyMd" weight="bold">{dateLabel}</AppText>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <AppText variant="captionSm" color="secondary">کل</AppText>
            <AppText variant="bodyMd" weight="bold">{item.total}</AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="captionSm" color="success">انجام شد</AppText>
            <AppText variant="bodyMd" weight="bold" color="success">{item.completed}</AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="captionSm" color="error">فراموش شد</AppText>
            <AppText variant="bodyMd" weight="bold" color="error">{item.missed}</AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="captionSm" color="tertiary">رد شد</AppText>
            <AppText variant="bodyMd" weight="bold" color="tertiary">{item.skipped}</AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="captionSm" color="primary">درصد</AppText>
            <AppText variant="bodyMd" weight="bold" color="primary">{Math.round(item.completionRate)}%</AppText>
          </View>
        </View>
      </View>
    );
  };

  return (
    <Screen contentPadding={0} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="بازگشت">
          <AppIcon name="ChevronLeft" size={24} color={theme.colors.text.primary} />
        </Pressable>
        <AppText variant="headingMd" weight="bold">عملکرد {toPersianDigits("30")} روز گذشته</AppText>
        <View style={{ width: 32 }} />
      </View>

      {isLoading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={performanceData}
          keyExtractor={(item) => item.date}
          renderItem={renderItem}
          contentContainerStyle={{ padding: theme.spacing.lg }}
          ListEmptyComponent={
            <View style={styles.center}>
              <AppText color="secondary">اطلاعاتی یافت نشد</AppText>
            </View>
          }
        />
      )}
    </Screen>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row-reverse',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: theme.spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border.secondary
    },
    backBtn: { padding: theme.spacing.xs },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: theme.spacing["6xl"] },
    card: {
      padding: theme.spacing.lg,
      borderRadius: theme.radius.md,
      marginBottom: theme.spacing.md,
    },
    statsRow: {
      flexDirection: 'row-reverse',
      justifyContent: 'space-between',
      marginTop: theme.spacing.md,
    },
    stat: {
      alignItems: 'center',
    }
  });
