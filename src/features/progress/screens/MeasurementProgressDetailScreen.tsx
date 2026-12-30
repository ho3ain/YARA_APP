import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import React, { useCallback, useMemo } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";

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
    <View style={styles.screen}>
      {/* Top Header */}
      <View style={styles.header}>
        <Pressable
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="بازگشت"
          hitSlop={12}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
        >
          <AppIcon name="ArrowLeft" size={theme.icons.md} color={theme.colors.text.primary} />
        </Pressable>

        <AppText variant="headingSm" weight="bold" numberOfLines={1} style={styles.headerTitle}>
          {title}
        </AppText>

        <View style={styles.headerSpacer} />
      </View>

      {/* Main Content */}
      {isLoading && !data ? (
        <View style={styles.center}>
          <Spinner size="large" />
        </View>
      ) : groupedData.length === 0 ? (
        <EmptyState
          title="هنوز اندازه‌گیری ثبت نشده است"
          message="ثبت‌های اندازه‌گیری در تب «امروز» به صورت خودکار در این قسمت نمایش داده می‌شوند."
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
              {/* Month Header e.g. "June 2026" */}
              <AppText variant="labelLg" weight="bold" style={styles.monthHeader}>
                {group.monthTitle}
              </AppText>

              {/* Month Measurement Logs */}
              <View style={styles.itemsList}>
                {group.items.map((item) => (
                  <Card key={item.id} style={styles.entryCard}>
                    <View style={styles.entryRow}>
                      {/* Left Side: Day & Date + Value */}
                      <View style={styles.entryLeft}>
                        <AppText variant="labelLg" weight="bold" style={styles.dateText}>
                          {item.dateLabel}
                        </AppText>
                        <AppText variant="captionMd" color="tertiary" style={styles.doseText}>
                          {item.valueLabel}
                        </AppText>
                      </View>

                      {/* Right Side: Recorded Time + Green Checkmark Badge */}
                      <View style={styles.entryRight}>
                        <AppText variant="labelMd" weight="semibold" style={styles.timeText}>
                          {item.timeLabel}
                        </AppText>

                        <View style={styles.checkBadge}>
                          <AppIcon name="Check" size={14} color="#1B8755" />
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
    </View>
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
    const monthName = d.toLocaleString("en-US", { month: "long" });
    const monthTitle = `${monthName} ${d.getFullYear()}`;

    const weekday = d.toLocaleString("en-US", { weekday: "long" });
    const shortDate = `${d.getMonth() + 1}/${d.getDate()}/${String(d.getFullYear()).slice(-2)}`;
    const dateLabel = `${weekday}, ${shortDate}`;

    const timeLabel = d.toLocaleString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });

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

function generateFallbackMeasurementLogs(title: string, unit = "mmHg", customVal?: string) {
  const t = title.toLowerCase();
  let defaultVal = "120 / 70 mmHg (65 bpm)";
  if (t.includes("sugar") || t.includes("glucose")) {
    defaultVal = "100 mg/dL";
  } else if (t.includes("heart") || t.includes("bpm")) {
    defaultVal = "60 bpm";
  } else if (t.includes("weight")) {
    defaultVal = "78 kg";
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
    screen: {
      flex: 1,
      backgroundColor: theme.colors.background.primary,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.xl,
      paddingBottom: theme.spacing.md,
      backgroundColor: theme.colors.background.primary,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border.secondary,
    },
    backButton: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    pressed: {
      opacity: theme.motion.pressed.opacity,
    },
    headerTitle: {
      flex: 1,
      textAlign: "center",
      marginHorizontal: theme.spacing.sm,
      color: theme.colors.text.primary,
    },
    headerSpacer: {
      width: 40,
    },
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
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    entryLeft: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    dateText: {
      color: theme.colors.text.primary,
    },
    doseText: {
      color: theme.colors.text.tertiary,
    },
    entryRight: {
      flexDirection: "row",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    timeText: {
      color: "#1B8755", // Forest Green matching Screenshot 3
    },
    checkBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: "#1B8755",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
    },
  });
}
