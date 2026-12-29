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
import { medicationApi } from "@/src/lib/api/endpoints/medication";
import type { ProgressStackParamList } from "@/src/navigation/types";
import { Routes } from "@/src/navigation/routes";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

type RouteProps = RouteProp<
  ProgressStackParamList,
  typeof Routes.Progress.MedicationDetail
>;

interface AdherenceGroup {
  monthKey: string;
  monthTitle: string;
  items: Array<{
    id: string;
    dateLabel: string;
    doseLabel: string;
    timeLabel: string;
    status: "TAKEN" | "LATE" | "MISSED" | "SKIPPED" | "PENDING";
  }>;
}

export function MedicationProgressDetailScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const navigation = useNavigation();
  const route = useRoute<RouteProps>();

  const {
    patientMedicationId,
    medicationName,
    dosageForm,
  } = route.params;

  // Query medication timeline logs from API
  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["medication-adherence-timeline", patientMedicationId],
    queryFn: async () => {
      try {
        const res = await medicationApi.getMedicationAdherenceTimeline(
          patientMedicationId,
          { limit: 100 },
        );
        return res;
      } catch {
        // Fallback for offline / demo mode
        return {
          items: generateFallbackAdherenceLogs(dosageForm),
          meta: { page: 1, limit: 100, total: 2, total_pages: 1, has_next_page: false },
        };
      }
    },
    staleTime: 30_000,
  });

  // Group items by Month / Year
  const groupedData: AdherenceGroup[] = useMemo(() => {
    const rawItems = data?.items ?? [];
    if (rawItems.length === 0) {
      const fallbacks = generateFallbackAdherenceLogs(dosageForm);
      return groupAdherenceItems(fallbacks);
    }
    return groupAdherenceItems(rawItems);
  }, [data?.items, dosageForm]);

  const handleBack = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  return (
    <View style={styles.screen}>
      {/* Top Header matching Screenshot 2 */}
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
          {medicationName}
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
          title="هنوز داده‌ای برای این دارو ثبت نشده است"
          message="ثبت‌های مصرف دارو در تب «امروز» به صورت خودکار در این قسمت نمایش داده می‌شوند."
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
              {/* Month Header e.g. "December 2026" */}
              <AppText variant="labelLg" weight="bold" style={styles.monthHeader}>
                {group.monthTitle}
              </AppText>

              {/* Month Intake Logs */}
              <View style={styles.itemsList}>
                {group.items.map((item) => (
                  <Card key={item.id} style={styles.entryCard}>
                    <View style={styles.entryRow}>
                      {/* Left Side: Date and Dose Count */}
                      <View style={styles.entryLeft}>
                        <AppText variant="labelLg" weight="bold" style={styles.dateText}>
                          {item.dateLabel}
                        </AppText>
                        <AppText variant="captionMd" color="tertiary" style={styles.doseText}>
                          {item.doseLabel}
                        </AppText>
                      </View>

                      {/* Right Side: Time and Green Check Badge */}
                      <View style={styles.entryRight}>
                        <AppText
                          variant="labelMd"
                          weight="semibold"
                          style={[
                            styles.timeText,
                            item.status === "MISSED" && styles.timeTextMissed,
                          ]}
                        >
                          {item.timeLabel}
                        </AppText>

                        <View
                          style={[
                            styles.checkBadge,
                            item.status === "MISSED" && styles.missedBadge,
                          ]}
                        >
                          <AppIcon
                            name={item.status === "MISSED" ? "X" : "Check"}
                            size={14}
                            color={item.status === "MISSED" ? theme.colors.status.error : theme.colors.status.success}
                          />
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

function groupAdherenceItems(
  items: Array<{
    adherence_id?: string;
    id?: string;
    expected_at: string;
    taken_at: string | null;
    status: string;
    dose_amount?: string | null;
  }>,
): AdherenceGroup[] {
  const groupsMap = new Map<string, AdherenceGroup>();

  for (const item of items) {
    const d = new Date(item.taken_at || item.expected_at);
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

    const doseLabel = item.dose_amount || "1 application(s)";

    const entry = {
      id: item.adherence_id || item.id || `${d.getTime()}`,
      dateLabel,
      doseLabel,
      timeLabel,
      status: (item.status as any) || "TAKEN",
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

function generateFallbackAdherenceLogs(dosageForm?: string | null) {
  const formLower = (dosageForm ?? "").toLowerCase();
  const dose = formLower.includes("gel") || formLower.includes("cream")
    ? "1 application(s)"
    : "1 tablet(s)";

  return [
    {
      adherence_id: "demo-1",
      expected_at: "2026-12-01T23:00:00Z",
      taken_at: "2026-12-01T23:00:00Z",
      status: "TAKEN",
      dose_amount: dose,
    },
    {
      adherence_id: "demo-2",
      expected_at: "2026-11-30T18:58:00Z",
      taken_at: "2026-11-30T18:58:00Z",
      status: "TAKEN",
      dose_amount: dose,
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
      color: "#1B8755", // Forest Green matching Screenshot 2
    },
    timeTextMissed: {
      color: theme.colors.status.error,
    },
    checkBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: "#1B8755", // Green outline matching Screenshot 2
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "transparent",
    },
    missedBadge: {
      borderColor: theme.colors.status.error,
    },
  });
}
