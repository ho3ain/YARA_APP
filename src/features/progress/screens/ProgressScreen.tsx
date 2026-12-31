import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";

import { formatLocalDateKey } from "@/src/shared/calendar/localDate";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { Button } from "@/src/components/ui/Button";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { StaleIndicator } from "@/src/components/feedback/StaleIndicator";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Screen } from "@/src/components/layout/Screen";
import { useNetInfo } from "@react-native-community/netinfo";
import {
  progressErrorMessage,
  type ProgressTimeRange,
} from "@/src/lib/api/endpoints/progress";
import { Routes } from "@/src/navigation";
import type { ProgressStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { useChartDirection } from "../hooks/useChartDirection";
import {
  usePatchProgressSection,
  useProgressDashboard,
  useProgressPersons,
  useProgressSubject,
  useSetProgressViewMode,
} from "../hooks/useProgress";
import { usePatientMedications } from "@/src/features/treatment/hooks/useMedications";
import { useTodayReminders } from "@/src/features/today/hooks/useReminders";
import { PersonPicker } from "@/src/components/ui/PersonPicker";
import { ProgressChartGrid } from "../components/charts/ProgressChartGrid";
import { ProgressExportOptionsSheet } from "../components/ProgressExportOptionsSheet";
import { ProgressListView } from "../components/list/ProgressListView";
import { ProgressModeSwitch } from "../components/ProgressModeSwitch";
import { ProgressScreenHeader } from "../components/ProgressScreenHeader";
import {
  ProgressFilterButton,
  type ProgressFilter,
} from "../components/ProgressFilterButton";
import { PROGRESS_FILTER_LABELS_FA } from "../components/progressTabLabels";
import {
  MedicationWeeklyPerformanceCard,
  type DayStatusPoint,
} from "../components/MedicationWeeklyPerformanceCard";
import {
  adherenceToDotStatus,
  buildMedicationDays,
  matchesMedicationEvent,
  medicationDayKeys,
} from "../utils/buildMedicationDays";
import { buildDayHeading } from "../utils/progressFormat";
import { mergeAllTabDays } from "../hooks/useProgress";
import {
  buildActivityCards,
  buildMeasurementCards,
} from "../utils/performanceCards";
import {
  MeasurementPerformanceCard,
} from "../components/MeasurementPerformanceCard";
import {
  ActivityPerformanceCard,
} from "../components/ActivityPerformanceCard";
import { useProgressStore } from "../state/progressStore";

type Nav = NativeStackNavigationProp<ProgressStackParamList, "Progress.Home">;

export function ProgressScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();
  const direction = useChartDirection();
  const { isConnected } = useNetInfo();

  const patientId = useProgressStore((state) => state.patientId);
  const tab = useProgressStore((state) => state.tab);
  const localMode = useProgressStore((state) => state.mode);
  const setPatient = useProgressStore((state) => state.setPatient);
  const setTab = useProgressStore((state) => state.setTab);
  const setMode = useProgressStore((state) => state.setMode);

  const canReturnToCaller = (navigation.getParent()?.getState()?.index ?? 0) > 0;
  const handleBack = useCallback(() => {
    navigation.getParent()?.goBack();
  }, [navigation]);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [openMenuSection, setOpenMenuSection] = useState<string | null>(null);

  const persons = useProgressPersons();
  const { person, patientId: resolvedPatientId } = useProgressSubject(
    persons.data,
    patientId,
  );

  const dashboard = useProgressDashboard({
    patientId: resolvedPatientId,
    tab,
    enabled: Boolean(person),
  });

  const { data: patientMedications = [], isLoading: isLoadingMedications } =
    usePatientMedications(resolvedPatientId ?? undefined);

  // Live Today's occurrences for instant reactive adherence updates
  const todayRemindersQuery = useTodayReminders(resolvedPatientId ?? undefined);
  const todayReminders = todayRemindersQuery.data ?? [];

  const patchSection = usePatchProgressSection(resolvedPatientId);
  const saveMode = useSetProgressViewMode(resolvedPatientId);

  const subjectPermissionsPending =
    !dashboard.data && (persons.isLoading || dashboard.isLoading);
  const permittedTabs = useMemo(
    () =>
      dashboard.data?.subject?.permitted_tabs ??
      (subjectPermissionsPending ? [] : person?.permitted_tabs ?? []),
    [
      dashboard.data?.subject?.permitted_tabs,
      person?.permitted_tabs,
      subjectPermissionsPending,
    ],
  );

  const mode = localMode ?? dashboard.data?.view?.view_mode ?? "charts";
  const hiddenCount = dashboard.data?.view?.hidden_sections?.length ?? 0;

  const filterCounts = useMemo(() => {
    if (!dashboard.data) return undefined;
    const result: Partial<Record<ProgressFilter, number>> = {};
    let all = 0;
    for (const key of ["medications", "measurements", "activities", "symptoms"] as const) {
      const count = dashboard.data.tabs?.[key]?.event_count ?? 0;
      result[key] = count;
      all += count;
    }
    result.all = all;
    return result;
  }, [dashboard.data]);

  const listDays = useMemo(() => {
    if (tab === "all") return mergeAllTabDays(dashboard.data).days;
    return dashboard.data?.tabs?.[tab]?.days ?? [];
  }, [dashboard.data, tab]);

  const handleModeChange = useCallback(
    (next: "list" | "charts") => {
      if (next === mode) return;
      setMode(next);
      saveMode.mutate(next, {
        onError: (error) => {
          setMode(mode);
          Toast.show({
            type: "error",
            text1: "ذخیرهٔ نمایش انجام نشد",
            text2: progressErrorMessage(error, "اتصال اینترنت خود را بررسی کنید."),
          });
        },
      });
    },
    [mode, saveMode, setMode],
  );

  const handleHideCard = useCallback(
    (sectionId: string) => {
      patchSection.mutate(
        { sectionId, hidden: true },
        {
          onSuccess: () =>
            Toast.show({
              type: "info",
              text1: "کارت پنهان شد",
              text2: "از «شخصی‌سازی نمایش» می‌توانید دوباره آن را فعال کنید.",
            }),
          onError: (error) =>
            Toast.show({ type: "error", text1: "پنهان‌کردن ناموفق بود", text2: progressErrorMessage(error) }),
        },
      );
    },
    [patchSection],
  );

  const handleRangeChange = useCallback(
    (sectionId: string, range: ProgressTimeRange, window?: { from: string; to: string }) => {
      patchSection.mutate(
        { sectionId, range, from: window?.from ?? null, to: window?.to ?? null },
        {
          onError: (error) =>
            Toast.show({
              type: "error",
              text1: "تغییر بازهٔ زمانی ذخیره نشد",
              text2: progressErrorMessage(error),
            }),
        },
      );
    },
    [patchSection],
  );

  // Navigate to Medication Progress Detail
  const handleOpenMedicationDetail = useCallback(
    (med: {
      id: string;
      name: string;
      dosageForm?: string | null;
      appearanceIcon?: string | null;
      appearanceColor?: string | null;
    }) => {
      navigation.navigate(Routes.Progress.MedicationDetail, {
        patientId: resolvedPatientId ?? undefined,
        patientMedicationId: med.id,
        medicationName: med.name,
        dosageForm: med.dosageForm,
        appearanceIcon: med.appearanceIcon,
        appearanceColor: med.appearanceColor,
      });
    },
    [navigation, resolvedPatientId],
  );

  // Navigate to Measurement Detail
  const handleOpenMeasurementDetail = useCallback(
    (item: { id: string; title: string; unitCode?: string; currentValue?: string }) => {
      navigation.navigate(Routes.Progress.MeasurementDetail, {
        patientId: resolvedPatientId ?? undefined,
        measurementId: item.id,
        title: item.title,
        unitCode: item.unitCode,
        currentValue: item.currentValue,
      });
    },
    [navigation, resolvedPatientId],
  );

  // Navigate to Activity Detail
  const handleOpenActivityDetail = useCallback(
    (item: { id: string; title: string; durationMinutes?: number; unitCode?: string }) => {
      navigation.navigate(Routes.Progress.ActivityDetail, {
        patientId: resolvedPatientId ?? undefined,
        activityId: item.id,
        title: item.title,
        durationMinutes: item.durationMinutes,
        unitCode: item.unitCode,
      });
    },
    [navigation, resolvedPatientId],
  );

  // The subject-local day keys are owned by the backend range; never derive
  // them from `new Date().toISOString()` (which shifts the day in Asia/Tehran).
  const rangeToDayKey = dashboard.data?.range?.to_day_key;
  const rangeFromDayKey = dashboard.data?.range?.from_day_key;
  const todayDayKey = rangeToDayKey ?? formatLocalDateKey(new Date());
  const medicationDayKeysWindow = useMemo(
    () => medicationDayKeys(todayDayKey, 7, rangeFromDayKey),
    [todayDayKey, rangeFromDayKey],
  );

  // Compute 7 days status from real database adherence events & live Today state
  const buildRealMedicationDays = useCallback(
    (pmId: string, pmName: string): DayStatusPoint[] =>
      buildMedicationDays({
        dayKeys: medicationDayKeysWindow,
        todayDayKey,
        pmId,
        pmName,
        adherenceDays: dashboard.data?.tabs?.medications?.days ?? [],
        todayOccurrences: todayReminders,
      }),
    [
      medicationDayKeysWindow,
      todayDayKey,
      dashboard.data?.tabs?.medications?.days,
      todayReminders,
    ],
  );

  // Only medications with at least one recorded action get a card. A drug
  // recorded once shows just its last recorded date + outcome («مصرف کردم» /
  // «مصرف نکردم»); a drug with multiple records keeps the 7-day strip.
  const realMedicationCards = useMemo(() => {
    const recordedEvents =
      dashboard.data?.tabs?.medications?.days?.flatMap((day) => day.events) ??
      [];
    type MedicationCardItem = {
      id: string;
      name: string;
      dosageForm: string | null;
      appearanceIcon: string | null;
      appearanceColor: string | null;
      displayMode: "last_7_days" | "past_entries";
      days?: DayStatusPoint[];
      lastEntryDate?: string;
      lastEntryStatus?: "taken" | "missed";
      lastEntryLabel?: string;
    };
    return patientMedications.flatMap((pm): MedicationCardItem[] => {
      const name = pm.custom_name || pm.medication?.name || "داروی فعال";
      const matched = recordedEvents.filter(
        (event) =>
          matchesMedicationEvent(event, pm.patient_medication_id, name) &&
          adherenceToDotStatus(event.status) !== null,
      );
      if (matched.length === 0) return [];

      const base = {
        id: pm.patient_medication_id,
        name,
        dosageForm: pm.medication?.dosage_form ?? null,
        appearanceIcon: pm.appearance_icon ?? null,
        appearanceColor: pm.appearance_color ?? null,
      };
      if (matched.length === 1) {
        const recorded = matched[0];
        const taken = adherenceToDotStatus(recorded.status) === "taken";
        const heading = buildDayHeading(recorded.day_key);
        return [
          {
            ...base,
            displayMode: "past_entries" as const,
            days: undefined,
            lastEntryDate: `آخرین ثبت: ${heading.relative ?? heading.fullLabel}`,
            lastEntryStatus: (taken ? "taken" : "missed") as "taken" | "missed",
            lastEntryLabel: taken ? "مصرف کردم" : "مصرف نکردم",
          },
        ];
      }
      return [
        {
          ...base,
          displayMode: "last_7_days" as const,
          days: buildRealMedicationDays(pm.patient_medication_id, name),
        },
      ];
    });
  }, [buildRealMedicationDays, dashboard.data?.tabs?.medications?.days, patientMedications]);

  // Real Database Measurements List parsed from dashboard — one card per
  // recorded metric, showing its latest real reading and real trend only.
  const realMeasurementCards = useMemo(
    () => buildMeasurementCards(dashboard.data?.tabs?.measurements?.days ?? []),
    [dashboard.data?.tabs?.measurements?.days],
  );

  // Real Database Activities List parsed from dashboard — one card per
  // recorded activity, with no fabricated bars or durations.
  const realActivityCards = useMemo(
    () => buildActivityCards(dashboard.data?.tabs?.activities?.days ?? []),
    [dashboard.data?.tabs?.activities?.days],
  );

  const chartCards = useMemo(() => (
    <ProgressChartGrid
      cards={dashboard.cards}
      tab={tab}
      direction={direction}
      hiddenCount={hiddenCount}
      patchPending={patchSection.isPending}
      onOpenCustomize={() => navigation.navigate(Routes.Progress.Customize)}
      onRequestHide={handleHideCard}
      onRequestRangeChange={handleRangeChange}
      openMenuSection={openMenuSection}
      setOpenMenuSection={setOpenMenuSection}
      onRetry={() => void dashboard.refetch()}
    />
  ), [
    dashboard.cards,
    dashboard.refetch,
    direction,
    handleHideCard,
    handleRangeChange,
    hiddenCount,
    navigation,
    openMenuSection,
    patchSection.isPending,
    tab,
  ]);

  const content = useMemo(() => {
    if (
      (persons.isLoading || dashboard.isLoading || isLoadingMedications) &&
      !dashboard.data &&
      patientMedications.length === 0
    ) {
      return (
        <View style={styles.flex}>
          <ProgressSkeletonList theme={theme} />
        </View>
      );
    }

    if (dashboard.error && !dashboard.data) {
      return (
        <ErrorState
          message={
            isConnected === false
              ? "برای مشاهده پیشرفت سلامت به اتصال اینترنت نیاز است."
              : progressErrorMessage(dashboard.error, "دریافت اطلاعات گزارش ناموفق بود.")
          }
          onRetry={() => void dashboard.refetch()}
          retryLabel="تلاش دوباره"
        />
      );
    }

    // Report list: date header + every recorded item of that day, for the
    // selected filter (or all categories merged chronologically).
    if (mode === "list") {
      if (!listDays.length) {
        return (
          <EmptyState
            title={`در ${PROGRESS_FILTER_LABELS_FA[tab]} ثبت جدیدی وجود ندارد`}
            message="فقط مواردی که مصرف یا عدم مصرفشان ثبت شده است در اینجا نمایش داده می‌شوند."
            illustration="noData"
          />
        );
      }
      return <ProgressListView days={listDays} totalEvents={dashboard.totalEvents} />;
    }

    // Charts mode: per-category performance cards + analytic charts.
    if (tab === "medications") {
      if (realMedicationCards.length === 0 && dashboard.cards.length === 0) {
        return (
          <EmptyState
            title="هنوز مصرف دارویی ثبت نشده است"
            message="با ثبت مصرف یا عدم مصرف داروها در بخش «امروز»، کارت‌ها و گزارش‌ها در اینجا نمایش داده می‌شوند."
            illustration="noData"
          />
        );
      }
      return (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.cardsListContent}
          showsVerticalScrollIndicator={false}
        >
          {realMedicationCards.map((item) => (
            <MedicationWeeklyPerformanceCard
              key={item.id}
              id={item.id}
              name={item.name}
              dosageForm={item.dosageForm}
              appearanceIcon={item.appearanceIcon}
              appearanceColor={item.appearanceColor}
              displayMode={item.displayMode}
              days={item.days}
              lastEntryDate={item.lastEntryDate}
              lastEntryStatus={item.lastEntryStatus}
              lastEntryLabel={item.lastEntryLabel}
              onPress={() => handleOpenMedicationDetail(item)}
            />
          ))}
          {dashboard.cards.length > 0 ? (
            <View style={styles.chartsSection}>
              <AppText variant="labelLg" weight="bold" style={styles.sectionHeader}>
                نمودارهای تحلیلی پایبندی به درمان
              </AppText>
              {chartCards}
            </View>
          ) : null}
        </ScrollView>
      );
    }

    if (tab === "measurements") {
      if (realMeasurementCards.length === 0 && dashboard.cards.length === 0) {
        return (
          <EmptyState
            title="هنوز اندازه‌گیری ثبت نشده است"
            message="با ثبت قند خون، فشار خون، وزن و... در بخش امروز، اطلاعات و نمودارها اینجا نمایش داده می‌شوند."
            illustration="noData"
          />
        );
      }
      return (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.cardsListContent}
          showsVerticalScrollIndicator={false}
        >
          {realMeasurementCards.map((item) => (
            <MeasurementPerformanceCard
              key={item.id}
              id={item.id}
              title={item.title}
              timeframe={item.timeframe}
              values={item.values}
              dateLabel={item.dateLabel}
              isSyncedWithHealthApp={item.isSyncedWithHealthApp}
              trendPoints={item.trendPoints}
              onPress={() => handleOpenMeasurementDetail(item)}
            />
          ))}
          {dashboard.cards.length > 0 ? (
            <View style={styles.chartsSection}>
              <AppText variant="labelLg" weight="bold" style={styles.sectionHeader}>
                نمودارهای تحلیلی شاخص‌های بالینی
              </AppText>
              {chartCards}
            </View>
          ) : null}
        </ScrollView>
      );
    }

    if (tab === "activities") {
      if (realActivityCards.length === 0 && dashboard.cards.length === 0) {
        return (
          <EmptyState
            title="هنوز فعالیتی ثبت نشده است"
            message="با ثبت تمرین‌های ورزشی و تنفس در بخش امروز، نمودارها در این بخش نمایش داده می‌شوند."
            illustration="noData"
          />
        );
      }
      return (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.cardsListContent}
          showsVerticalScrollIndicator={false}
        >
          {realActivityCards.map((item) => (
            <ActivityPerformanceCard
              key={item.id}
              id={item.id}
              title={item.title}
              timeframe={item.timeframe}
              mainValue={item.mainValue}
              subCaption={item.subCaption}
              isSyncedWithHealthApp={item.isSyncedWithHealthApp}
              onPress={() => handleOpenActivityDetail(item)}
            />
          ))}
          {dashboard.cards.length > 0 ? (
            <View style={styles.chartsSection}>
              <AppText variant="labelLg" weight="bold" style={styles.sectionHeader}>
                نمودارهای تحلیلی فعالیت‌های سلامت
              </AppText>
              {chartCards}
            </View>
          ) : null}
        </ScrollView>
      );
    }

    return chartCards;
  }, [
    chartCards,
    dashboard.cards,
    dashboard.data,
    dashboard.error,
    dashboard.isLoading,
    dashboard.refetch,
    dashboard.totalEvents,
    handleHideCard,
    handleOpenActivityDetail,
    handleOpenMeasurementDetail,
    handleOpenMedicationDetail,
    handleRangeChange,
    isConnected,
    isLoadingMedications,
    listDays,
    mode,
    patientMedications.length,
    persons.isLoading,
    realActivityCards,
    realMeasurementCards,
    realMedicationCards,
    styles.cardsListContent,
    styles.chartsSection,
    styles.flex,
    styles.sectionHeader,
    tab,
    theme,
  ]);

  return (
    <Screen
      edges={["top", "left", "right", "bottom"]}
      contentPadding={0}
      footer={
        <View
          style={[
            styles.footer,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
            },
          ]}
        >
          <Button
            title="شخصی‌سازی نمایش کارت‌ها"
            variant="outline"
            size="md"
            leftIcon="SlidersHorizontal"
            fullWidth
            onPress={() => navigation.navigate(Routes.Progress.Customize)}
          />
          <AppText
            variant="captionSm"
            color="tertiary"
            align="center"
            style={styles.sourceNote}
          >
            داده‌های این گزارش بر پایه ثبت‌های شما در «یارا سلامت» تهیه شده است.
          </AppText>
        </View>
      }
    >
      {/* Standardized Transparent Header */}
      <ProgressScreenHeader
        person={person}
        range={dashboard.data?.range}
        onOpenPersons={() => setPickerOpen(true)}
        onExport={() => setExportSheetOpen(true)}
        onViewOnline={() => navigation.navigate(Routes.Progress.OnlineView)}
        onBack={canReturnToCaller ? handleBack : undefined}
      />

      {/* Top Segmented Tabs: Charts vs List */}
      <ProgressModeSwitch mode={mode} onChange={handleModeChange} saving={saveMode.isPending} />

      {/* Single filter button for all report categories */}
      <ProgressFilterButton
        active={tab}
        permitted={permittedTabs}
        counts={filterCounts}
        onSelect={setTab}
      />

      {dashboard.isFetching && !dashboard.isLoading ? <StaleIndicator /> : null}

      {isConnected === false ? (
        <View style={[styles.offline, { backgroundColor: theme.colors.status.warningSoft }]}>
          <AppIcon name="WifiOff" size={theme.icons.sm} color={theme.colors.status.warning} />
          <AppText variant="captionMd" color="secondary" style={{ flex: 1, textAlign: "right" }}>
            اتصال اینترنت قطع است؛ آخرین اطلاعات ذخیره‌شده نمایش داده می‌شود.
          </AppText>
        </View>
      ) : null}

      <View style={styles.flex}>{content}</View>

      <ProgressExportOptionsSheet
        visible={exportSheetOpen}
        onClose={() => setExportSheetOpen(false)}
        onPickPdf={() => navigation.navigate(Routes.Progress.ExportPdf)}
        onPickOnline={() => navigation.navigate(Routes.Progress.OnlineView)}
      />

      <PersonPicker
        visible={pickerOpen}
        persons={
          persons.data?.map((p) => ({
            id: p.patient_id,
            name: p.is_self ? `${p.display_name} (من)` : p.display_name,
            subtitle: p.is_self ? "پرونده سلامت شما" : "زیرپوشش",
          })) ?? null
        }
        selectedId={resolvedPatientId}
        isLoading={persons.isPending}
        errorMessage={persons.error ? progressErrorMessage(persons.error, "دریافت لیست افراد ناموفق بود.") : null}
        onRetry={() => void persons.refetch()}
        onClose={() => setPickerOpen(false)}
        onSelect={(next) => {
          setPatient(next.id);
          setPickerOpen(false);
        }}
      />
    </Screen>
  );
}

function ProgressSkeletonList({ theme }: { theme: AppTheme }) {
  const bar = {
    height: 12,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.background.secondary,
  } as const;
  return (
    <View style={{ padding: theme.spacing.md, gap: theme.spacing.md }} accessibilityLabel="در حال بارگذاری">
      {[0, 1, 2, 3].map((index) => (
        <View
          key={index}
          style={{
            padding: theme.spacing.md,
            borderRadius: theme.radius.lg,
            borderWidth: 1,
            borderColor: theme.colors.border.secondary,
            backgroundColor: theme.colors.background.surface,
            gap: theme.spacing.sm,
          }}
        >
          <View style={[bar, { width: "42%" }]} />
          <View style={[bar, { width: "70%", opacity: 0.65 }]} />
          <View style={[bar, { width: "28%", opacity: 0.45 }]} />
        </View>
      ))}
    </View>
  );
}

const createStyles = (theme: AppTheme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    cardsListContent: {
      padding: theme.spacing.lg,
      paddingBottom: theme.spacing["4xl"],
    },
    chartsSection: {
      marginTop: theme.spacing.xl,
      gap: theme.spacing.md,
    },
    sectionHeader: {
      textAlign: "right",
      color: theme.colors.text.secondary,
      marginBottom: theme.spacing.xs,
    },
    offline: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      marginHorizontal: theme.spacing.lg,
      marginVertical: theme.spacing.sm,
      padding: theme.spacing.sm,
      borderRadius: theme.radius.md,
    },
    footer: {
      paddingHorizontal: theme.spacing.lg,
      paddingTop: theme.spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    sourceNote: {
      marginTop: theme.spacing.xs,
    },
  });
