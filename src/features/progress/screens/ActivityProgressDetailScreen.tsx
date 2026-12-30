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

  // Query or fallback items matching Screenshot 3
  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["activity-logs-detail", title],
    queryFn: async () => {
      // Returns structured logs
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
    <View style={styles.screen}>
      {/* Top Header matching Screenshot 3 */}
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
          title="هنوز فعالیتی ثبت نشده است"
          message="ثبت‌های فعالیت در تب «امروز» به صورت خودکار در این قسمت نمایش داده می‌شوند."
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
              {/* Month Header e.g. "November 2026" */}
              <AppText variant="labelLg" weight="bold" style={styles.monthHeader}>
                {group.monthTitle}
              </AppText>

              {/* Month Activity Logs matching Screenshot 3 */}
              <View style={styles.itemsList}>
                {group.items.map((item) => (
                  <Card key={item.id} style={styles.entryCard}>
                    <View style={styles.entryRow}>
                      {/* Left Side: Day & Date + Duration */}
                      <View style={styles.entryLeft}>
                        <AppText variant="labelLg" weight="bold" style={styles.dateText}>
                          {item.dateLabel}
                        </AppText>
                        <AppText variant="captionMd" color="tertiary" style={styles.doseText}>
                          {item.durationLabel}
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

    const durationLabel = `${item.durationMinutes} minute(s)`;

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
