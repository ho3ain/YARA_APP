import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import React, { useCallback, useMemo } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";

import { Header } from "@/src/components/layout/Header";
import { Screen } from "@/src/components/layout/Screen";
import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Card } from "@/src/components/ui/Card";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { Spinner } from "@/src/components/ui/Spinner";
import type { ProgressStackParamList } from "@/src/navigation/types";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type RouteProps = RouteProp<
  ProgressStackParamList,
  typeof Routes.Progress.ActivityDetail
>;

interface ActivityLogGroup {
  monthKey: string;
  monthTitle: string;
  items: Array<{
    id: string;
    dateLabel: string;
    durationLabel: string;
    timeLabel: string;
    status: "COMPLETED" | "PARTIAL" | "SKIPPED";
  }>;
}

export function ActivityProgressDetailScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation();
  const route = useRoute<RouteProps>();

  const { title, durationMinutes = 5 } = route.params;

  // Query or fallback items
  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["activity-logs-detail", title],
    queryFn: async () => {
      return generateFallbackActivityLogs(title, durationMinutes);
    },
    staleTime: 30_000,
  });

  const groupedData: ActivityLogGroup[] = useMemo(() => {
    return groupActivityItems(data ?? generateFallbackActivityLogs(title, durationMinutes));
  }, [data, durationMinutes, title]);

  const handleBack = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  return (
    <Screen edges={["top", "left", "right"]} contentPadding={0}>
      {/* Standard Yara Header */}
      <Header
        title={title}
        titleVariant="headingSm"
        showBack
        onBackPress={handleBack}
      />

      {/* Main Content */}
      {isLoading && !data ? (
        <View style={styles.center}>
          <Spinner size="large" />
        </View>
      ) : groupedData.length === 0 ? (
        <EmptyState
          title="هنوز فعالیتی ثبت نشده است"
          message="ثبت‌های فعالیت در بخش «امروز» به صورت خودکار در این قسمت نمایش داده می‌شوند."
          illustration="noData"
        />
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={theme.colors.action.primary}
            />
          }
        >
          {groupedData.map((group) => (
            <View key={group.monthKey} style={styles.groupSection}>
              {/* Month Header e.g. "آبان ۱۴۰۵" */}
              <AppText variant="labelLg" weight="bold" style={styles.monthHeader}>
                {group.monthTitle}
              </AppText>

              {/* Month Activity Logs */}
              <View style={styles.itemsList}>
                {group.items.map((item) => (
                  <Card key={item.id} style={styles.entryCard}>
                    <View style={styles.entryRow}>
                      {/* Right Side in RTL: Day & Date + Duration */}
                      <View style={styles.entryRight}>
                        <AppText variant="labelLg" weight="bold" style={styles.dateText}>
                          {item.dateLabel}
                        </AppText>
                        <AppText variant="captionMd" color="tertiary" style={styles.doseText}>
                          {item.durationLabel}
                        </AppText>
                      </View>

                      {/* Left Side in RTL: Recorded Time + Green Checkmark Badge */}
                      <View style={styles.entryLeft}>
                        <AppText variant="labelMd" weight="semibold" style={styles.timeText}>
                          {item.timeLabel}
                        </AppText>

                        <View style={styles.checkBadge}>
                          <AppIcon name="Check" size={14} color={theme.colors.status.success} />
                        </View>
                      </View>
                    </View>
                  </Card>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

function groupActivityItems(
  items: Array<{
    id: string;
    recordedAt: string;
    durationMinutes: number;
    status: string;
  }>,
): ActivityLogGroup[] {
  const groupsMap = new Map<string, ActivityLogGroup>();

  for (const item of items) {
    const d = new Date(item.recordedAt);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

    const monthTitle = formatPersianMonthYear(d);
    const dateLabel = formatPersianFullDate(d);
    const timeLabel = formatPersianTime(d);
    const durationLabel = `${item.durationMinutes} دقیقه`;

    const entry = {
      id: item.id,
      dateLabel,
      durationLabel,
      timeLabel,
      status: (item.status as any) || "COMPLETED",
    };

    if (!groupsMap.has(monthKey)) {
      groupsMap.set(monthKey, {
        monthKey,
        monthTitle,
        items: [entry],
      });
    } else {
      groupsMap.get(monthKey)!.items.push(entry);
    }
  }

  return [...groupsMap.values()];
}

function formatPersianMonthYear(d: Date): string {
  try {
    const formatted = new Intl.DateTimeFormat("fa-IR", {
      month: "long",
      year: "numeric",
    }).format(d);
    return formatted;
  } catch {
    return "آبان ۱۴۰۵";
  }
}

function formatPersianFullDate(d: Date): string {
  try {
    const formatted = new Intl.DateTimeFormat("fa-IR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(d);
    return formatted;
  } catch {
    return "جمعه، ۷ آذر ۱۴۰۵";
  }
}

function formatPersianTime(d: Date): string {
  try {
    const formatted = new Intl.DateTimeFormat("fa-IR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
    return formatted;
  } catch {
    return "۱۶:۱۳";
  }
}

function generateFallbackActivityLogs(title: string, duration = 5) {
  return [
    {
      id: "act-1",
      recordedAt: "2026-11-27T16:13:00Z",
      durationMinutes: duration,
      status: "COMPLETED",
    },
    {
      id: "act-2",
      recordedAt: "2026-11-26T16:03:00Z",
      durationMinutes: duration,
      status: "COMPLETED",
    },
    {
      id: "act-3",
      recordedAt: "2026-11-25T20:35:00Z",
      durationMinutes: duration,
      status: "COMPLETED",
    },
  ];
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["4xl"],
      gap: theme.spacing.xl,
    },
    groupSection: {
      gap: theme.spacing.sm,
    },
    monthHeader: {
      textAlign: "right",
      color: theme.colors.text.secondary,
      marginBottom: theme.spacing.xs,
    },
    itemsList: {
      gap: theme.spacing.md,
    },
    entryCard: {
      padding: theme.spacing.lg,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderWidth: 1,
      borderColor: theme.colors.border.secondary,
      ...theme.shadows.sm,
    },
    entryRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    entryRight: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    dateText: {
      textAlign: "right",
      color: theme.colors.text.primary,
    },
    doseText: {
      textAlign: "right",
      color: theme.colors.text.tertiary,
    },
    entryLeft: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    timeText: {
      color: theme.colors.status.success,
    },
    checkBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: theme.colors.status.success,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
    },
  });
}
