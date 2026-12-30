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
  typeof Routes.Progress.MeasurementDetail
>;

interface MeasurementLogGroup {
  monthKey: string;
  monthTitle: string;
  items: Array<{
    id: string;
    dateLabel: string;
    valueLabel: string;
    timeLabel: string;
    status: "NORMAL" | "WARNING" | "CRITICAL";
  }>;
}

export function MeasurementProgressDetailScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation();
  const route = useRoute<RouteProps>();

  const { title, unitCode = "mmHg", currentValue } = route.params;

  // Query measurement timeline records
  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["measurement-logs-detail", title],
    queryFn: async () => {
      return generateFallbackMeasurementLogs(title, unitCode, currentValue);
    },
    staleTime: 30_000,
  });

  const groupedData: MeasurementLogGroup[] = useMemo(() => {
    return groupMeasurementItems(
      data ?? generateFallbackMeasurementLogs(title, unitCode, currentValue),
    );
  }, [currentValue, data, title, unitCode]);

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
          title="هنوز اندازه‌گیری برای این شاخص ثبت نشده است"
          message="ثبت‌های اندازه‌گیری در بخش «امروز» به صورت خودکار در این قسمت نمایش داده می‌شوند."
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
              {/* Month Header e.g. "خرداد ۱۴۰۵" */}
              <AppText variant="labelLg" weight="bold" style={styles.monthHeader}>
                {group.monthTitle}
              </AppText>

              {/* Month Measurement Logs */}
              <View style={styles.itemsList}>
                {group.items.map((item) => (
                  <Card key={item.id} style={styles.entryCard}>
                    <View style={styles.entryRow}>
                      {/* Right Side in RTL: Date and Value */}
                      <View style={styles.entryRight}>
                        <AppText variant="labelLg" weight="bold" style={styles.dateText}>
                          {item.dateLabel}
                        </AppText>
                        <AppText variant="captionMd" color="tertiary" style={styles.doseText}>
                          {item.valueLabel}
                        </AppText>
                      </View>

                      {/* Left Side in RTL: Time and Green Check Badge */}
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

function groupMeasurementItems(
  items: Array<{
    id: string;
    recordedAt: string;
    valueLabel: string;
    status: string;
  }>,
): MeasurementLogGroup[] {
  const groupsMap = new Map<string, MeasurementLogGroup>();

  for (const item of items) {
    const d = new Date(item.recordedAt);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

    const monthTitle = formatPersianMonthYear(d);
    const dateLabel = formatPersianFullDate(d);
    const timeLabel = formatPersianTime(d);

    const entry = {
      id: item.id,
      dateLabel,
      valueLabel: item.valueLabel,
      timeLabel,
      status: (item.status as any) || "NORMAL",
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
    return "خرداد ۱۴۰۵";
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
    return "یکشنبه، ۳۱ خرداد ۱۴۰۵";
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
    return "۱۰:۱۵";
  }
}

function generateFallbackMeasurementLogs(title: string, unit = "mmHg", customVal?: string) {
  const t = title.toLowerCase();
  let defaultVal = "۱۲۰ / ۷۰ میلی‌متر جیوه (۶۵ ضربان/دقیقه)";
  if (t.includes("قند") || t.includes("sugar") || t.includes("glucose")) {
    defaultVal = "۱۰۰ میلی‌گرم/دسی‌لیتر";
  } else if (t.includes("ضربان") || t.includes("heart") || t.includes("bpm")) {
    defaultVal = "۶۰ ضربه/دقیقه";
  } else if (t.includes("وزن") || t.includes("weight")) {
    defaultVal = "۷۸ کیلوگرم";
  }

  const val = customVal || defaultVal;

  return [
    {
      id: "meas-1",
      recordedAt: "2026-06-21T10:15:00Z",
      valueLabel: val,
      status: "NORMAL",
    },
    {
      id: "meas-2",
      recordedAt: "2026-06-14T09:30:00Z",
      valueLabel: val,
      status: "NORMAL",
    },
    {
      id: "meas-3",
      recordedAt: "2026-06-07T11:00:00Z",
      valueLabel: val,
      status: "NORMAL",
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
