import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import React, { useCallback, useMemo } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";

import { MedicationSelectionHeader } from "@/src/features/treatment/components/MedicationSelectionHeader";
import { progressApi } from "@/src/lib/api/endpoints/progress";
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

  const { patientId, title } = route.params;

  // FEAT-002 R-06: every recorded date for this measurement, from the same
  // server aggregate the dashboard cards are built from (this screen used
  // to query a permanent empty list). Wide window + generous per-day limit
  // so no recorded day is clipped away.
  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["measurement-logs-detail", patientId ?? "self", title],
    queryFn: async () => {
      const aggregate = await progressApi.aggregate({
        patient_id: patientId,
        tab: "measurements",
        range: "last_12_months",
        limit: 200,
      });
      const days = aggregate.tabs?.measurements?.days ?? [];
      return days.flatMap((day) =>
        day.events
          .filter((event) => event.title.trim() === title.trim())
          .map((event) => ({
            id: event.id,
            recordedAt: event.at,
            valueLabel:
              event.fields
                .map((field) => `${field.value} ${field.label}`.trim())
                .filter(Boolean)
                .join(" · ") ||
              event.primary_value ||
              "",
            status: event.status?.code ?? "",
          })),
      );
    },
    staleTime: 30_000,
  });

  const groupedData: MeasurementLogGroup[] = useMemo(() => {
    return groupMeasurementItems(data ?? []);
  }, [data]);

  const handleBack = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  return (
    <Screen edges={["top", "left", "right"]} contentPadding={0}>
      {/* Standard Centered Yara Header */}
      <MedicationSelectionHeader
        title={title}
        showBack
        onBack={handleBack}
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
                  <Card key={item.id} style={styles.entryCard} testID={`progress-detail-${item.id}`}>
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

  // FEAT-002 R-06: newest first.
  const newestFirst = [...items].sort(
    (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
  );

  for (const item of newestFirst) {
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

  return [...groupsMap.values()].sort((a, b) =>
    a.monthKey < b.monthKey ? 1 : a.monthKey > b.monthKey ? -1 : 0,
  );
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
