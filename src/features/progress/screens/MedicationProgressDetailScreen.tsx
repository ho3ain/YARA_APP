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
import {
  progressApi,
  type ProgressEvent,
} from "@/src/lib/api/endpoints/progress";
import { matchesMedicationEvent } from "../utils/buildMedicationDays";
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

/**
 * One recorded consumption, mapped from the Progress aggregate — the exact
 * source the report page itself renders. The detail page used to read the
 * adherence timeline instead, whose underlying rows can miss an action the
 * aggregate shows (e.g. a dose recorded on ۱۱ دی visible in the report but
 * absent here). Reading the same source guarantees both pages agree.
 */
interface DetailItem {
  id: string;
  instantISO: string;
  status: AdherenceGroup["items"][number]["status"];
  doseRaw: string | null;
  note: string | null;
  appearanceIcon: string | null;
  appearanceColor: string | null;
}

function detailItemFromEvent(
  event: ProgressEvent,
  fallback: {
    appearanceIcon?: string | null;
    appearanceColor?: string | null;
  },
): DetailItem | null {
  const instantISO = event.recorded_at || event.at;
  if (!instantISO || Number.isNaN(new Date(instantISO).getTime())) return null;
  const code = String(event.status?.code ?? "")
    .trim()
    .toLowerCase();
  const status: DetailItem["status"] =
    code === "taken" || code === "done" || code === "completed"
      ? "TAKEN"
      : code === "late"
        ? "LATE"
        : code === "skipped"
          ? "SKIPPED"
          : code === "pending"
            ? "PENDING"
            : "MISSED";
  return {
    id: event.id,
    instantISO,
    status,
    doseRaw:
      event.primary_value?.trim() ||
      event.fields[0]?.value ||
      null,
    note: event.note?.trim() || null,
    appearanceIcon: event.appearance_icon ?? fallback.appearanceIcon ?? null,
    appearanceColor: event.appearance_color ?? fallback.appearanceColor ?? null,
  };
}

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
    patientId,
    patientMedicationId,
    medicationName,
    dosageForm,
    appearanceIcon,
    appearanceColor,
  } = route.params;

  // Same server aggregate the report page renders (wide window, generous
  // per-day limit), filtered to this medication — so every consumption the
  // report shows appears here too, newest first.
  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["medication-detail-history", patientId ?? "self", patientMedicationId],
    queryFn: async (): Promise<DetailItem[]> => {
      const aggregate = await progressApi.aggregate({
        patient_id: patientId,
        tab: "medications",
        range: "last_12_months",
        limit: 200,
      });
      const days = aggregate.tabs?.medications?.days ?? [];
      return days.flatMap((day) =>
        day.events
          .filter((event) =>
            matchesMedicationEvent(event, patientMedicationId, medicationName),
          )
          .map((event) =>
            detailItemFromEvent(event, { appearanceIcon, appearanceColor }),
          )
          .filter((item): item is DetailItem => item !== null),
      );
    },
    staleTime: 30_000,
  });

  const groupedData: AdherenceGroup[] = useMemo(() => {
    if (!data?.length) return [];
    return groupAdherenceItems(data, { dosageForm });
  }, [data, dosageForm]);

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
  items: DetailItem[],
  fallback: {
    dosageForm?: string | null;
  },
): AdherenceGroup[] {
  const groupsMap = new Map<string, AdherenceGroup>();

  // Newest first, regardless of API day-group order.
  const newestFirst = [...items].sort(
    (a, b) => new Date(b.instantISO).getTime() - new Date(a.instantISO).getTime(),
  );

  for (const item of newestFirst) {
    const d = new Date(item.instantISO);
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
      formatPersianDoseFa(item.doseRaw, fallback.dosageForm) ??
      (persianDosageFormWord(fallback.dosageForm)
        ? `۱ ${persianDosageFormWord(fallback.dosageForm)}`
        : null);

    const entry = {
      id: item.id || `${d.getTime()}`,
      dateLabel,
      doseLabel,
      timeLabel,
      status: item.status,
      note: item.note,
      appearanceIcon: item.appearanceIcon,
      appearanceColor: item.appearanceColor,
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
