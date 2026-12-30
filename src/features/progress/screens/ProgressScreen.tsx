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

  const { data: patientMedications = [] } = usePatientMedications(
    resolvedPatientId ?? undefined,
  );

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

  // Persian 7 days of week
  const last7Days = useMemo(() => buildLast7DaysFa(), []);

  // Persian Medication list items
  const medicationCardsList = useMemo(() => {
    if (patientMedications && patientMedications.length > 0) {
      return patientMedications.map((pm, idx) => ({
        id: pm.patient_medication_id,
        name: pm.custom_name || pm.medication?.name || "داروی مصرفی فعال",
        dosageForm: pm.medication?.dosage_form ?? null,
        appearanceIcon: pm.appearance_icon ?? null,
        appearanceColor: pm.appearance_color ?? null,
        displayMode: (idx === 0 ? "last_7_days" : "past_entries") as "last_7_days" | "past_entries",
        lastEntryDate: idx === 1 ? "۳ آذر" : idx === 2 ? "۳۰ آبان" : undefined,
      }));
    }

    return [
      {
        id: "med-1",
        name: "ژل متوکسی پسورالن ۰.۰۰۵٪",
        dosageForm: "gel",
        appearanceIcon: "gel",
        appearanceColor: theme.colors.action.primarySoft,
        displayMode: "last_7_days" as const,
      },
      {
        id: "med-2",
        name: "قرص استازولامید ۲۵۰ میلی‌گرم",
        dosageForm: "tablet",
        appearanceIcon: "tablet",
        appearanceColor: theme.colors.action.primarySoft,
        displayMode: "past_entries" as const,
        lastEntryDate: "۳ آذر",
      },
      {
        id: "med-3",
        name: "قرص آدمپاس ۲.۵ میلی‌گرم",
        dosageForm: "tablet",
        appearanceIcon: "tablet",
        appearanceColor: theme.colors.action.primarySoft,
        displayMode: "past_entries" as const,
        lastEntryDate: "۳۰ آبان",
      },
      {
        id: "med-4",
        name: "قرص آموکساپین ۱۰۰ میلی‌گرم",
        dosageForm: "tablet",
        appearanceIcon: "tablet",
        appearanceColor: theme.colors.action.primarySoft,
        displayMode: "past_entries" as const,
      },
    ];
  }, [patientMedications, theme.colors.action.primarySoft]);

  // Persian Measurement Cards
  const measurementCardsList = useMemo(
    () => [
      {
        id: "meas-bp",
        title: "فشار خون",
        timeframe: "سالانه",
        values: [
          { label: "۱۲۰ سیستولیک" },
          { label: "۷۰ دیاستولیک" },
          { label: "۶۵ ضربان/دقیقه" },
        ],
        dateLabel: "۳۱ خرداد ۱۴۰۵",
        unitCode: "mmHg",
        currentValue: "۱۲۰ / ۷۰ میلی‌متر جیوه (۶۵ ضربه/دقیقه)",
        trendPoints: [
          { x: 15, y: 35 },
          { x: 50, y: 22 },
          { x: 85, y: 10 },
        ],
      },
      {
        id: "meas-bs",
        title: "قند خون (بعد از غذا)",
        timeframe: "سالانه",
        values: [{ label: "۱۰۰ میلی‌گرم/دسی‌لیتر" }],
        dateLabel: "۱۷ خرداد ۱۴۰۵",
        unitCode: "mg/dL",
        currentValue: "۱۰۰ میلی‌گرم/دسی‌لیتر",
        trendPoints: [{ x: 75, y: 25 }],
      },
      {
        id: "meas-hr",
        title: "ضربان قلب استراحت",
        timeframe: "سالانه",
        values: [{ label: "۶۰ ضربه/دقیقه" }],
        dateLabel: "۳ تیر ۱۴۰۵",
        unitCode: "bpm",
        currentValue: "۶۰ ضربه/دقیقه",
        trendPoints: [{ x: 80, y: 18 }],
      },
      {
        id: "meas-wt",
        title: "وزن بدن",
        timeframe: "سالانه",
        values: [{ label: "۷۸ کیلوگرم" }],
        dateLabel: "۳۰ خرداد ۱۴۰۵",
        unitCode: "kg",
        currentValue: "۷۸ کیلوگرم",
        isSyncedWithHealthApp: true,
        trendPoints: [
          { x: 25, y: 30 },
          { x: 85, y: 26 },
        ],
      },
    ],
    [],
  );

  // Persian Activity Cards
  const activityCardsList = useMemo(
    () => [
      {
        id: "act-breath",
        title: "تمرین تنفس و آرامش",
        timeframe: "سالانه",
        mainValue: "۱۵ دقیقه",
        subCaption: "مجموع آبان ماه",
        chartType: "12_months" as const,
        activeMonthIndex: 7, // آبان
        activeMonthValue: 15,
        durationMinutes: 15,
      },
      {
        id: "act-eat",
        title: "تغذیه و وعده غذایی",
        timeframe: "۳۰ روز گذشته",
        mainValue: "۵ دقیقه",
        subCaption: "۲۶ روز پیش (مجموع)",
        chartType: "30_days" as const,
        durationMinutes: 5,
      },
      {
        id: "act-fit",
        title: "تمرینات ورزشی و بدنسازی",
        timeframe: "سالانه",
        mainValue: "۱۰ دقیقه",
        subCaption: "مجموع خرداد ماه",
        chartType: "12_months" as const,
        activeMonthIndex: 2, // خرداد
        activeMonthValue: 10,
        durationMinutes: 10,
      },
      {
        id: "act-steps",
        title: "تعداد گام‌ها (پیاده‌روی)",
        timeframe: "۷ روز گذشته",
        mainValue: "۲۷۶ قدم",
        isSyncedWithHealthApp: true,
        chartType: "7_days" as const,
        durationMinutes: 20,
      },
    ],
    [],
  );

  const content = useMemo(() => {
    if ((persons.isLoading || dashboard.isLoading) && !dashboard.data) {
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

    // 1. Medications Domain Tab
    if (tab === "medications") {
      if (mode === "charts") {
        return (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.cardsListContent}
            showsVerticalScrollIndicator={false}
          >
            {medicationCardsList.map((item) => (
              <MedicationWeeklyPerformanceCard
                key={item.id}
                id={item.id}
                name={item.name}
                dosageForm={item.dosageForm}
                appearanceIcon={item.appearanceIcon}
                appearanceColor={item.appearanceColor}
                displayMode={item.displayMode}
                days={last7Days}
                lastEntryDate={item.lastEntryDate}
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
            message="با ثبت اطلاعات در بخش «امروز»، این قسمت به صورت خودکار به‌روز می‌شود."
            illustration="noData"
          />
        );
      }
      return <ProgressListView days={days} totalEvents={dashboard.totalEvents} />;
    }

    // 2. Measurements Domain Tab
    if (tab === "measurements") {
      if (mode === "charts") {
        return (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.cardsListContent}
            showsVerticalScrollIndicator={false}
          >
            {measurementCardsList.map((item) => (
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

    // 3. Activities Domain Tab
    if (tab === "activities") {
      if (mode === "charts") {
        return (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.cardsListContent}
            showsVerticalScrollIndicator={false}
          >
            {activityCardsList.map((item) => (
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
    activityCardsList,
    dashboard,
    direction,
    handleHideCard,
    handleOpenActivityDetail,
    handleOpenMeasurementDetail,
    handleOpenMedicationDetail,
    handleRangeChange,
    hiddenCount,
    isConnected,
    last7Days,
    measurementCardsList,
    medicationCardsList,
    mode,
    navigation,
    openMenuSection,
    patchSection.isPending,
    persons.isLoading,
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
      {/* Standardized Header */}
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

function buildLast7DaysFa(): DayStatusPoint[] {
  const points: DayStatusPoint[] = [];
  const now = new Date();
  const persianDayNames = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const isToday = i === 0;
    const dayKey = d.toISOString().slice(0, 10);
    // JS getDay(): 0 is Sunday. In Iran/Persian calendar: Saturday is 0 (شنبه), Sunday is 1 (یکشنبه)...
    const jsDay = d.getDay();
    const faDayIdx = (jsDay + 1) % 7;
    const dayLabel = persianDayNames[faDayIdx];

    points.push({
      dayKey,
      dayLabel,
      isToday,
      status: isToday ? "pending" : "empty",
    });
  }

  return points;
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
