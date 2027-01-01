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
import { MedicationAppearanceGlyph } from "@/src/features/treatment/components/MedicationAppearanceGlyph";
import {
  medicationAppearanceColor,
  medicationAppearanceFill,
  medicationAppearanceFallbackInk,
  medicationAppearanceInk,
} from "@/src/features/treatment/utils/medicationAppearance";
import { Screen } from "@/src/components/layout/Screen";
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
import {
  formatPersianClock,
  formatPersianDoseFa,
  persianDosageFormWord,
} from "../utils/progressFormat";

type RouteProps = RouteProp<
  ProgressStackParamList,
  typeof Routes.Progress.MedicationDetail
>;

type TimelineItem = Awaited<
  ReturnType<typeof medicationApi.getMedicationAdherenceTimeline>
>["items"][number];

interface AdherenceGroup {
  monthKey: string;
  monthTitle: string;
  items: {
    id: string;
    dateLabel: string;
    doseLabel: string | null;
    timeLabel: string;
    status: "TAKEN" | "LATE" | "MISSED" | "SKIPPED" | "PENDING";
    note: string | null;
    appearanceIcon: string | null;
    appearanceColor: string | null;
  }[];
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
    appearanceIcon,
    appearanceColor,
  } = route.params;

  // Authoritative user-recorded intake logs (same source as the Progress
  // report). FEAT-002 R-06: page through the whole timeline so the detail
  // lists EVERY date the medication was taken, not just the first 100.
  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["medication-adherence-timeline", patientMedicationId],
    queryFn: async () => {
      try {
        const items: TimelineItem[] = [];
        let page = 1;
        let hasNext = true;
        while (hasNext) {
          const result = await medicationApi.getMedicationAdherenceTimeline(
            patientMedicationId,
            { limit: 100, page },
          );
          items.push(...result.items);
          hasNext = result.meta.has_next_page;
          page += 1;
        }
        return {
          items,
          meta: { page: 1, limit: 100, total: items.length, total_pages: 1, has_next_page: false },
        };
      } catch {
        return {
          items: [],
          meta: { page: 1, limit: 100, total: 0, total_pages: 0, has_next_page: false },
        };
      }
    },
    staleTime: 30_000,
  });

  const groupedData: AdherenceGroup[] = useMemo(() => {
    const rawItems = data?.items ?? [];
    if (rawItems.length === 0) return [];
    return groupAdherenceItems(rawItems, {
      dosageForm,
      appearanceIcon,
      appearanceColor,
    });
  }, [data?.items, dosageForm, appearanceIcon, appearanceColor]);

  const handleBack = useCallback(() => {
    navigation.goBack();
  }, [navigation]);

  return (
    <Screen edges={["top", "left", "right"]} contentPadding={0}>
      <MedicationSelectionHeader
        title={medicationName}
        showBack
        onBack={handleBack}
      />

      {isLoading && !data ? (
        <View style={styles.center}>
          <Spinner size="large" />
        </View>
      ) : groupedData.length === 0 ? (
        <EmptyState
          title="هنوز مصرفی برای این دارو ثبت نشده است"
          message="ثبت‌های مصرف دارو در بخش «امروز» به صورت خودکار در این قسمت نمایش داده می‌شوند."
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
              <AppText variant="labelLg" weight="bold" style={styles.monthHeader}>
                {group.monthTitle}
              </AppText>

              <View style={styles.itemsList}>
                {group.items.map((item) => {
                  const taken = item.status === "TAKEN" || item.status === "LATE";
                  const iconBg = item.appearanceColor
                    ? medicationAppearanceColor(theme, item.appearanceColor)
                    : theme.colors.background.secondary;
                  const iconInk = item.appearanceColor
                    ? medicationAppearanceInk(theme, item.appearanceColor)
                    : taken
                      ? theme.colors.status.success
                      : theme.colors.status.error;
                  const iconFill = item.appearanceColor
                    ? medicationAppearanceFill(theme, item.appearanceColor)
                    : undefined;
                  const iconFallbackInk = item.appearanceColor
                    ? medicationAppearanceFallbackInk(theme, item.appearanceColor)
                    : iconInk;

                  return (
                    <Card key={item.id} style={styles.entryCard} testID={`progress-detail-${item.id}`}>
                      <View style={styles.entryRow}>
                        <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
                          <MedicationAppearanceGlyph
                            icon={item.appearanceIcon}
                            dosageForm={dosageForm ?? null}
                            size={20}
                            color={iconInk}
                            fill={iconFill}
                            fallbackColor={iconFallbackInk}
                          />
                        </View>

                        <View style={styles.entryMain}>
                          <View style={styles.entryMetaRow}>
                            {item.doseLabel ? (
                              <AppText variant="labelMd" weight="bold" style={styles.doseText}>
                                {item.doseLabel}
                              </AppText>
                            ) : null}
                            <AppText variant="captionMd" color="secondary" style={styles.timeText}>
                              {item.timeLabel}
                            </AppText>
                          </View>
                          <AppText variant="captionSm" color="tertiary" style={styles.dateText}>
                            {item.dateLabel}
                          </AppText>
                        </View>

                        <View
                          style={[
                            styles.checkBadge,
                            { backgroundColor: taken ? theme.colors.status.success : theme.colors.status.error },
                          ]}
                          accessibilityLabel={`وضعیت: ${taken ? "مصرف شد" : "مصرف نشد"}`}
                          accessibilityRole="image"
                        >
                          <AppIcon
                            name={taken ? "Check" : "X"}
                            size={14}
                            color="#FFFFFF"
                          />
                        </View>
                      </View>

                      {item.note ? (
                        <AppText variant="captionMd" color="secondary" style={styles.noteText}>
                          {`یادداشت: ${item.note}`}
                        </AppText>
                      ) : null}
                    </Card>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

function groupAdherenceItems(
  items: TimelineItem[],
  fallback: {
    dosageForm?: string | null;
    appearanceIcon?: string | null;
    appearanceColor?: string | null;
  },
): AdherenceGroup[] {
  const groupsMap = new Map<string, AdherenceGroup>();

  // FEAT-002 R-06: newest first, regardless of API page order.
  const newestFirst = [...items].sort((a, b) => {
    const aInstant = new Date(a.recorded_at || a.taken_at || a.created_at || a.expected_at).getTime();
    const bInstant = new Date(b.recorded_at || b.taken_at || b.created_at || b.expected_at).getTime();
    return bInstant - aInstant;
  });

  for (const item of newestFirst) {
    const instant =
      item.recorded_at || item.taken_at || item.created_at || item.expected_at;
    const d = new Date(instant);
    if (Number.isNaN(d.getTime())) continue;
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const monthTitle = formatPersianMonthYear(d);
    const dateLabel = formatPersianFullDate(d);
    const timeLabel = formatPersianClock(
      new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Tehran",
      }).format(d),
    );
    const doseLabel =
      formatPersianDoseFa(
        item.dose_taken != null
          ? String(item.dose_taken)
          : item.dose_amount ?? null,
        fallback.dosageForm,
      ) ??
      (persianDosageFormWord(fallback.dosageForm)
        ? `۱ ${persianDosageFormWord(fallback.dosageForm)}`
        : null);
    const status = String(item.status ?? "")
      .trim()
      .toUpperCase() as AdherenceGroup["items"][number]["status"];

    const entry = {
      id: item.adherence_id || `${d.getTime()}`,
      dateLabel,
      doseLabel,
      timeLabel,
      status,
      note: item.note?.trim() || null,
      appearanceIcon: item.appearance_icon ?? fallback.appearanceIcon ?? null,
      appearanceColor: item.appearance_color ?? fallback.appearanceColor ?? null,
    };

    const group = groupsMap.get(monthKey);
    if (group) group.items.push(entry);
    else groupsMap.set(monthKey, { monthKey, monthTitle, items: [entry] });
  }

  // Month groups newest-first as well (insertion order already follows the
  // descending item sort, but never rely on it implicitly).
  return [...groupsMap.values()].sort((a, b) =>
    a.monthKey < b.monthKey ? 1 : a.monthKey > b.monthKey ? -1 : 0,
  );
}

function formatPersianMonthYear(d: Date): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Tehran",
    }).format(d);
  } catch {
    return "آذر ۱۴۰۵";
  }
}

function formatPersianFullDate(d: Date): string {
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Tehran",
    }).format(d);
  } catch {
    return "سه‌شنبه، ۱۱ آذر ۱۴۰۵";
  }
}

function makeStyles(theme: AppTheme) {
  return StyleSheet.create({
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    scroll: { flex: 1 },
    scrollContent: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["4xl"],
      gap: theme.spacing.xl,
      direction: "rtl",
    },
    groupSection: { gap: theme.spacing.sm },
    monthHeader: {
      textAlign: "right",
      color: theme.colors.text.secondary,
      marginBottom: theme.spacing.xs,
    },
    itemsList: { gap: theme.spacing.sm },
    entryCard: {
      padding: theme.spacing.md,
      borderRadius: theme.radius.xl,
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.border.secondary,
      direction: "rtl",
    },
    entryRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
    },
    iconBox: {
      width: 34,
      height: 34,
      borderRadius: theme.radius.md,
      alignItems: "center",
      justifyContent: "center",
    },
    entryMain: { flex: 1, gap: 2 },
    entryMetaRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      flexWrap: "wrap",
      gap: theme.spacing.sm,
    },
    doseText: {
      textAlign: "right",
      color: theme.colors.text.primary,
    },
    timeText: { textAlign: "right" },
    dateText: { textAlign: "right" },
    checkBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    noteText: {
      marginTop: theme.spacing.xs,
      textAlign: "right",
    },
  });
}
