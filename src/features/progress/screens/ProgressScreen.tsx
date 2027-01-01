import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";

import { formatLocalDateKey } from "@/src/shared/calendar/localDate";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { AppText } from "@/src/components/ui/AppText";
import { EmptyState } from "@/src/components/feedback/EmptyState";
import { StaleIndicator } from "@/src/components/feedback/StaleIndicator";
import { ErrorState } from "@/src/components/feedback/ErrorState";
import { Screen } from "@/src/components/layout/Screen";
import { useNetInfo } from "@react-native-community/netinfo";
import {
  progressErrorMessage,
  type ProgressTab,
  type ProgressTimeRange,
} from "@/src/lib/api/endpoints/progress";
import { Routes } from "@/src/navigation";
import type { ProgressStackParamList } from "@/src/navigation/types";
import { useAppTheme } from "@/src/theme/useAppTheme";
import type { AppTheme } from "@/src/theme/types";

import { useChartDirection } from "../hooks/useChartDirection";
import {
  mergeAllTabDays,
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
  PROGRESS_FILTER_LABELS_FA,
  PROGRESS_TAB_LABELS_FA,
  PROGRESS_TAB_ORDER,
} from "../components/progressTabLabels";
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
import { buildShortDayLabelFa } from "../utils/progressFormat";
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
import {
  isLocalCareRecipientId,
  useLocalCareRecipientsStore,
} from "@/src/features/treatment/state/localCareRecipientsStore";

type Nav = NativeStackNavigationProp<ProgressStackParamList, "Progress.Home">;

export function ProgressScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<Nav>();
  const direction = useChartDirection();
  const { isConnected } = useNetInfo();

  const patientId = useProgressStore((state) => state.patientId);
  const filters = useProgressStore((state) => state.filters);
  const tab = useProgressStore((state) => state.tab);
  const localMode = useProgressStore((state) => state.mode);
  const setPatient = useProgressStore((state) => state.setPatient);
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

  // FEAT-002 R-03: people created locally on this device (wizard drafts with
  // no server profile) join the recipient list next to the server-linked
  // people. A local person has no server records: no dashboard/medication
  // read is ever issued for their device-only id — the report simply shows
  // its honest empty states under their name.
  const localRecipients = useLocalCareRecipientsStore((s) => s.recipients);
  const hydrateLocalRecipients = useLocalCareRecipientsStore((s) => s.hydrate);
  React.useEffect(() => {
    void hydrateLocalRecipients();
  }, [hydrateLocalRecipients]);
  const localPerson = isLocalCareRecipientId(patientId)
    ? (localRecipients.find((r) => r.id === patientId) ?? null)
    : null;
  const isLocalSubject = Boolean(localPerson);

  const dashboard = useProgressDashboard({
    patientId: resolvedPatientId,
    tab,
    enabled: Boolean(person) && !isLocalSubject,
  });

  const { data: patientMedications = [], isLoading: isLoadingMedications } =
    usePatientMedications(resolvedPatientId ?? undefined, {
      enabled: !isLocalSubject,
    });

  // Live Today's occurrences for instant reactive adherence updates
  const todayRemindersQuery = useTodayReminders(
    resolvedPatientId ?? undefined,
    undefined,
    { enabled: !isLocalSubject },
  );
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

  const selectedFilters = useMemo(() => filters ?? [tab], [filters, tab]);
  const multiFilter = selectedFilters.length > 1 && !selectedFilters.includes("all");

  const listDays = useMemo(() => {
    if (tab === "all" || multiFilter) {
      return mergeAllTabDays(dashboard.data, selectedFilters).days;
    }
    return dashboard.data?.tabs?.[tab]?.days ?? [];
  }, [dashboard.data, multiFilter, selectedFilters, tab]);

  const handleModeChange = useCallback(
    (next: "list" | "charts") => {
      if (next === mode) return;
      setMode(next);
      // A device-local subject has no server layout to save to (R-03).
      if (isLocalSubject) return;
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
    [isLocalSubject, mode, saveMode, setMode],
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
        return [
          {
            ...base,
            displayMode: "past_entries" as const,
            days: undefined,
            // Above the circle, a single taken day shows just its short
            // date («۱۴ آذر») — no weekday, year or relative words.
            lastEntryDate: buildShortDayLabelFa(recorded.day_key),
            lastEntryStatus: (taken ? "taken" : "missed") as "taken" | "missed",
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

    // Charts mode: one trend section per selected category that actually
    // has recorded data — per-item trend cards first, then that category's
    // analytic charts. A category with nothing recorded renders no box at
    // all; the filter pill above decides which categories are shown.
    const visibleCategories = PROGRESS_TAB_ORDER.filter(
      (category) =>
        (selectedFilters.includes("all") ||
          selectedFilters.includes(category)) &&
        (permittedTabs.length === 0 || permittedTabs.includes(category)),
    );
    const cardsByTab = dashboard.cardsByTab;
    const sectionHasData = (category: ProgressTab): boolean => {
      if (category === "medications") return realMedicationCards.length > 0;
      if (category === "measurements") {
        return (
          realMeasurementCards.length > 0 ||
          (cardsByTab.measurements?.length ?? 0) > 0
        );
      }
      if (category === "activities") {
        return (
          realActivityCards.length > 0 ||
          (cardsByTab.activities?.length ?? 0) > 0
        );
      }
      return (cardsByTab.symptoms?.length ?? 0) > 0;
    };
    const renderedCategories = visibleCategories.filter(sectionHasData);

    if (renderedCategories.length === 0) {
      // A single selected category keeps its plain, specific empty state.
      if (visibleCategories.length === 1 && visibleCategories[0] === "medications") {
        return (
          <EmptyState
            title="هنوز مصرف دارویی ثبت نشده است"
            message="با ثبت مصرف یا عدم مصرف داروها در بخش «امروز»، کارت‌ها و گزارش‌ها در اینجا نمایش داده می‌شوند."
            illustration="noData"
          />
        );
      }
      if (visibleCategories.length === 1 && visibleCategories[0] === "measurements") {
        return (
          <EmptyState
            title="هنوز اندازه‌گیری ثبت نشده است"
            message="با ثبت قند خون، فشار خون، وزن و... در بخش امروز، اطلاعات و نمودارها اینجا نمایش داده می‌شوند."
            illustration="noData"
          />
        );
      }
      if (visibleCategories.length === 1 && visibleCategories[0] === "activities") {
        return (
          <EmptyState
            title="هنوز فعالیتی ثبت نشده است"
            message="با ثبت تمرین‌های ورزشی و تنفس در بخش امروز، نمودارها در این بخش نمایش داده می‌شوند."
            illustration="noData"
          />
        );
      }
      if (visibleCategories.length === 1 && visibleCategories[0] === "symptoms") {
        return (
          <EmptyState
            title="هنوز علائمی ثبت نشده است"
            message="با ثبت علائم و حال در بخش امروز، روندها در اینجا نمایش داده می‌شوند."
            illustration="noData"
          />
        );
      }
      return (
        <EmptyState
          title="هنوز داده‌ای برای نمایش وجود ندارد"
          message="با ثبت دارو، اندازه‌گیری، فعالیت یا علائم در بخش «امروز»، روندها و نمودارها در اینجا نمایش داده می‌شوند."
          illustration="noData"
        />
      );
    }

    // The hidden-cards note belongs to the first chart grid only.
    const firstChartCategory = renderedCategories.find(
      (category) =>
        category !== "medications" && (cardsByTab[category]?.length ?? 0) > 0,
    );
    return (
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.cardsListContent}
        showsVerticalScrollIndicator={false}
      >
        {renderedCategories.map((category) => {
          const categoryCards = cardsByTab[category] ?? [];
          // Medication adherence analytics stay hidden by product decision;
          // the per-drug 7-day strip is that category's trend view.
          const showCharts = category !== "medications" && categoryCards.length > 0;
          const gridHiddenCount =
            showCharts && category === firstChartCategory ? hiddenCount : 0;
          return (
            <View key={category} style={styles.chartSection}>
              {renderedCategories.length > 1 ? (
                <AppText variant="labelLg" weight="bold" style={styles.sectionHeader}>
                  {PROGRESS_TAB_LABELS_FA[category]}
                </AppText>
              ) : null}
              {category === "medications"
                ? realMedicationCards.map((item) => (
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
                      onPress={() => handleOpenMedicationDetail(item)}
                    />
                  ))
                : null}
              {category === "measurements"
                ? realMeasurementCards.map((item) => (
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
                  ))
                : null}
              {category === "activities"
                ? realActivityCards.map((item) => (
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
                  ))
                : null}
              {showCharts ? (
                <ProgressChartGrid
                  bare
                  cards={categoryCards}
                  tab={category}
                  direction={direction}
                  hiddenCount={gridHiddenCount}
                  patchPending={patchSection.isPending}
                  onOpenCustomize={() => navigation.navigate(Routes.Progress.Customize)}
                  onRequestHide={handleHideCard}
                  onRequestRangeChange={handleRangeChange}
                  openMenuSection={openMenuSection}
                  setOpenMenuSection={setOpenMenuSection}
                  onRetry={() => void dashboard.refetch()}
                />
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    );
  }, [
    dashboard.cardsByTab,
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
    hiddenCount,
    isConnected,
    isLoadingMedications,
    listDays,
    mode,
    openMenuSection,
    patchSection.isPending,
    permittedTabs,
    selectedFilters,
    patientMedications.length,
    persons.isLoading,
    realActivityCards,
    realMeasurementCards,
    realMedicationCards,
    styles.cardsListContent,
    styles.chartSection,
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
        personDisplayName={localPerson?.name}
        range={dashboard.data?.range}
        onOpenPersons={() => setPickerOpen(true)}
        onExport={() => setExportSheetOpen(true)}
        onViewOnline={() => navigation.navigate(Routes.Progress.OnlineView)}
        onBack={canReturnToCaller ? handleBack : undefined}
      />

      {/* Tab row: Charts/List segmented tabs (full width) */}
      <View
        style={[
          styles.toolbar,
          {
            backgroundColor: theme.colors.background.surface,
            borderColor: theme.colors.border.secondary,
          },
        ]}
      >
        <ProgressModeSwitch
          mode={mode}
          onChange={handleModeChange}
          saving={saveMode.isPending}
          chrome={false}
        />
      </View>

      {/* Filter area below the tabs: one button opens the combined
          filter + customize page. */}
      <View
        style={[
          styles.filterArea,
          {
            backgroundColor: theme.colors.background.surface,
            borderColor: theme.colors.border.secondary,
          },
        ]}
      >
        {/* One button for both: filter + display customization share the
            same page (Progress.Customize), per owner feedback. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="فیلتر و شخصی‌سازی نمایش"
          accessibilityState={{
            selected: selectedFilters.length > 0 && !selectedFilters.includes("all"),
          }}
          testID="progress-filter-customize-button"
          onPress={() => navigation.navigate(Routes.Progress.Customize)}
          style={({ pressed }) => [
            styles.customizeButton,
            {
              borderColor:
                selectedFilters.length > 0 && !selectedFilters.includes("all")
                  ? theme.colors.action.primary
                  : theme.colors.border.secondary,
              backgroundColor:
                selectedFilters.length > 0 && !selectedFilters.includes("all")
                  ? theme.colors.action.primarySoft
                  : theme.colors.background.surface,
            },
            pressed && styles.customizePressed,
          ]}
        >
          <AppIcon
            name="SlidersHorizontal"
            size={theme.icons.sm}
            color={theme.colors.action.primary}
          />
        </Pressable>
      </View>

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
          persons.data || localRecipients.length
            ? [
                ...(persons.data?.map((p) => ({
                  id: p.patient_id,
                  name: p.is_self ? `${p.display_name} (من)` : p.display_name,
                  subtitle: p.is_self ? "پرونده سلامت شما" : "زیرپوشش",
                })) ?? []),
                ...localRecipients
                  .filter(
                    (r) =>
                      !persons.data?.some((p) => p.patient_id === r.id),
                  )
                  .map((r) => ({
                    id: r.id,
                    name: r.name,
                    subtitle: "ثبت‌شده روی این دستگاه",
                  })),
              ]
            : null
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
      gap: theme.spacing.sm,
    },
    toolbar: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    filterArea: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: theme.spacing.sm,
      paddingHorizontal: theme.spacing.sm,
      paddingVertical: theme.spacing.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    customizeButton: {
      width: theme.accessibility.touchTarget,
      height: theme.accessibility.touchTarget,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: theme.radius.pill,
      borderWidth: 1,
    },
    customizePressed: {
      opacity: theme.motion.pressed.opacity,
    },
    chartSection: {
      gap: theme.spacing.md,
      marginBottom: theme.spacing.xl,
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
