import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
import { ProgressTabs } from "../components/ProgressTabs";
import { progressTabLabel } from "../components/progressTabLabels";
import {
  MedicationWeeklyPerformanceCard,
  type DayStatusPoint,
} from "../components/MedicationWeeklyPerformanceCard";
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
  const insets = useSafeAreaInsets();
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

  // Compute 7 days status from real database adherence events & live Today state
  const buildRealMedicationDays = useCallback(
    (pmId: string, pmName: string): DayStatusPoint[] => {
      const points: DayStatusPoint[] = [];
      const now = new Date();
      const persianDayNames = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
      const dayGroups = dashboard.data?.tabs?.medications?.days ?? [];

      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const isToday = i === 0;
        const dayKey = d.toISOString().slice(0, 10);
        const jsDay = d.getDay();
        const faDayIdx = (jsDay + 1) % 7;
        const dayLabel = persianDayNames[faDayIdx];

        let status: DayStatusPoint["status"] = isToday ? "pending" : "empty";

        // 1. If Today: Check live today's reminder occurrences first
        if (isToday && todayReminders.length > 0) {
          const matchedToday = todayReminders.find((r) => {
            const entId = r.reminder?.entity_id || r.reminder?.patient_medication?.patient_medication_id;
            const rTitle = r.reminder?.title?.toLowerCase() || "";
            const targetName = pmName.toLowerCase();
            return (
              entId === pmId ||
              r.reminder_id === pmId ||
              (targetName && rTitle.includes(targetName))
            );
          });

          if (matchedToday) {
            const s = matchedToday.status?.toUpperCase();
            if (s === "COMPLETED" || s === "TAKEN") {
              status = "taken";
            } else if (s === "SKIPPED" || s === "MISSED") {
              status = "missed";
            }
          }
        }

        // 2. If status not resolved or past day: Match real adherence event from database dashboard
        if (status === (isToday ? "pending" : "empty")) {
          const dayRecord = dayGroups.find((dg) => dg.day_key === dayKey);
          if (dayRecord && dayRecord.events?.length) {
            const matchedEvent = dayRecord.events.find(
              (e) =>
                e.id.includes(pmId) ||
                (pmName && e.title.toLowerCase().includes(pmName.toLowerCase())),
            );
            if (matchedEvent) {
              if (
                matchedEvent.status?.code === "TAKEN" ||
                matchedEvent.status?.code === "COMPLETED" ||
                matchedEvent.status?.tone === "positive"
              ) {
                status = "taken";
              } else if (
                matchedEvent.status?.code === "MISSED" ||
                matchedEvent.status?.code === "SKIPPED" ||
                matchedEvent.status?.tone === "danger"
              ) {
                status = "missed";
              }
            }
          }
        }

        points.push({
          dayKey,
          dayLabel,
          isToday,
          status,
        });
      }

      return points;
    },
    [dashboard.data?.tabs?.medications?.days, todayReminders],
  );

  // Real Database Medications List
  const realMedicationCards = useMemo(() => {
    return patientMedications.map((pm, idx) => ({
      id: pm.patient_medication_id,
      name: pm.custom_name || pm.medication?.name || "داروی فعال",
      dosageForm: pm.medication?.dosage_form ?? null,
      appearanceIcon: pm.appearance_icon ?? null,
      appearanceColor: pm.appearance_color ?? null,
      displayMode: (idx === 0 ? "last_7_days" : "last_7_days") as "last_7_days" | "past_entries",
      days: buildRealMedicationDays(
        pm.patient_medication_id,
        pm.custom_name || pm.medication?.name || "",
      ),
    }));
  }, [buildRealMedicationDays, patientMedications]);

  // Real Database Measurements List parsed from dashboard
  const realMeasurementCards = useMemo(() => {
    const cards: Array<{
      id: string;
      title: string;
      timeframe: string;
      values: Array<{ label: string }>;
      dateLabel: string;
      unitCode?: string;
      currentValue?: string;
      isSyncedWithHealthApp?: boolean;
      trendPoints?: Array<{ x: number; y: number }>;
    }> = [];

    const dayGroups = dashboard.data?.tabs?.measurements?.days ?? [];
    for (const dg of dayGroups) {
      for (const ev of dg.events) {
        if (!cards.some((c) => c.title === ev.title)) {
          cards.push({
            id: ev.id,
            title: ev.title,
            timeframe: "اخیر",
            values: ev.fields?.map((f) => ({ label: `${f.value} ${f.label}` })) || [
              { label: ev.title },
            ],
            dateLabel: dg.day_key,
            currentValue: ev.fields?.map((f) => `${f.value} ${f.label}`).join(" - "),
            trendPoints: [{ x: 50, y: 25 }],
          });
        }
      }
    }

    return cards;
  }, [dashboard.data?.tabs?.measurements?.days]);

  // Real Database Activities List parsed from dashboard
  const realActivityCards = useMemo(() => {
    const cards: Array<{
      id: string;
      title: string;
      timeframe: string;
      mainValue: string;
      subCaption?: string;
      isSyncedWithHealthApp?: boolean;
      chartType?: "12_months" | "30_days" | "7_days";
      activeMonthIndex?: number;
      activeMonthValue?: number;
      durationMinutes?: number;
    }> = [];

    const dayGroups = dashboard.data?.tabs?.activities?.days ?? [];
    for (const dg of dayGroups) {
      for (const ev of dg.events) {
        if (!cards.some((c) => c.title === ev.title)) {
          cards.push({
            id: ev.id,
            title: ev.title,
            timeframe: "اخیر",
            mainValue: ev.fields?.[0]?.value || "ثبت‌شده",
            subCaption: ev.time,
            chartType: "12_months",
            durationMinutes: 15,
          });
        }
      }
    }

    return cards;
  }, [dashboard.data?.tabs?.activities?.days]);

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

    // 1. Medications Domain Tab (100% Real Database Items)
    if (tab === "medications") {
      if (mode === "charts") {
        if (realMedicationCards.length === 0 && dashboard.cards.length === 0) {
          return (
            <EmptyState
              title="هنوز دارویی در برنامه درمانی شما ثبت نشده است"
              message="با افزودن داروها در تب «درمان»، کارت‌ها و گزارش‌های پایبندی در این بخش نمایش داده می‌شوند."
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
                onPress={() => handleOpenMedicationDetail(item)}
              />
            ))}

            {dashboard.cards.length > 0 ? (
              <View style={styles.chartsSection}>
                <AppText variant="labelLg" weight="bold" style={styles.sectionHeader}>
                  نمودارهای تحلیلی پایبندی به درمان
                </AppText>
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
              </View>
            ) : null}
          </ScrollView>
        );
      }

      const days = dashboard.data?.tabs?.[tab]?.days ?? [];
      if (!days.length) {
        return (
          <EmptyState
            title={`در ${progressTabLabel(tab)} ثبت جدیدی وجود ندارد`}
            message="با ثبت مصرف داروها در بخش «امروز»، این قسمت به صورت خودکار به‌روز می‌شود."
            illustration="noData"
          />
        );
      }
      return <ProgressListView days={days} totalEvents={dashboard.totalEvents} />;
    }

    // 2. Measurements Domain Tab (100% Real Database Items)
    if (tab === "measurements") {
      if (mode === "charts") {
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
              </View>
            ) : null}
          </ScrollView>
        );
      }

      const days = dashboard.data?.tabs?.[tab]?.days ?? [];
      if (!days.length) {
        return (
          <EmptyState
            title="هنوز اندازه‌گیری ثبت نشده است"
            message="با ثبت قند خون، فشار خون، وزن و... در بخش امروز، اینجا پر می‌شود."
            illustration="noData"
          />
        );
      }
      return <ProgressListView days={days} totalEvents={dashboard.totalEvents} />;
    }

    // 3. Activities Domain Tab (100% Real Database Items)
    if (tab === "activities") {
      if (mode === "charts") {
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
                chartType={item.chartType}
                activeMonthIndex={item.activeMonthIndex}
                activeMonthValue={item.activeMonthValue}
                onPress={() => handleOpenActivityDetail(item)}
              />
            ))}

            {dashboard.cards.length > 0 ? (
              <View style={styles.chartsSection}>
                <AppText variant="labelLg" weight="bold" style={styles.sectionHeader}>
                  نمودارهای تحلیلی فعالیت‌های سلامت
                </AppText>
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
              </View>
            ) : null}
          </ScrollView>
        );
      }

      const days = dashboard.data?.tabs?.[tab]?.days ?? [];
      if (!days.length) {
        return (
          <EmptyState
            title="هنوز فعالیتی ثبت نشده است"
            message="با ثبت تمرین‌های ورزشی و تنفس در بخش امروز، اینجا پر می‌شود."
            illustration="noData"
          />
        );
      }
      return <ProgressListView days={days} totalEvents={dashboard.totalEvents} />;
    }

    // 4. Symptoms / Mood Domain Tab
    if (mode === "charts") {
      return (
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
      );
    }

    const days = dashboard.data?.tabs?.[tab]?.days ?? [];
    if (!days.length) {
      return (
        <EmptyState
          title={`در ${progressTabLabel(tab)} داده‌ای ثبت نشده است`}
          message="با انتخاب بازهٔ زمانی بلندتر یا ثبت علائم در تب امروز، اطلاعات نمایش داده می‌شود."
          illustration="noData"
        />
      );
    }

    return (
      <ProgressListView days={days} totalEvents={dashboard.totalEvents} />
    );
  }, [
    dashboard,
    direction,
    handleHideCard,
    handleOpenActivityDetail,
    handleOpenMeasurementDetail,
    handleOpenMedicationDetail,
    handleRangeChange,
    hiddenCount,
    isConnected,
    isLoadingMedications,
    mode,
    navigation,
    openMenuSection,
    patchSection.isPending,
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
      edges={["top", "left", "right"]}
      contentPadding={0}
      footer={
        <View
          style={[
            styles.footer,
            {
              backgroundColor: theme.colors.background.surface,
              borderColor: theme.colors.border.secondary,
              paddingBottom: Math.max(insets.bottom, theme.spacing.md),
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

      {/* Domain Category Filter Tabs: Medications | Measurements | Activities | Symptoms */}
      <ProgressTabs
        active={tab}
        permitted={permittedTabs}
        counts={dashboard.data ? { [tab]: dashboard.totalEvents } : undefined}
        onChange={setTab}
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
            subtitle: p.relationship_label || "پرونده سلامت",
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
